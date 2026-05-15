package handlers

import (
	"context"
	"net/http"
	"time"

	"crm-system-backend/internal/auth"
	"crm-system-backend/internal/models"
	"crm-system-backend/internal/repository"

	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type DocumentHandler struct {
	docs *repository.DocumentRepo
}

func NewDocumentHandler() *DocumentHandler {
	return &DocumentHandler{docs: &repository.DocumentRepo{}}
}

func (h *DocumentHandler) List(c *gin.Context) {
	projectID := c.Query("projectId")
	if projectID == "" {
		BadRequest(c, "projectId query parameter is required")
		return
	}

	pid, err := parseObjectID(projectID)
	if err != nil {
		BadRequest(c, "invalid projectId")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	docs, err := h.docs.FindByProject(ctx, pid, c.Query("status"))
	if err != nil {
		ServerError(c, "failed to fetch documents")
		return
	}

	if docs == nil {
		docs = []models.Document{}
	}
	OK(c, "documents fetched successfully", docs)
}

func (h *DocumentHandler) Create(c *gin.Context) {
	userID, err := parseObjectID(auth.GetUserID(c))
	if err != nil {
		BadRequest(c, "invalid user")
		return
	}

	var body struct {
		Title       string               `json:"title" binding:"required"`
		Content     string               `json:"content"`
		ProjectID   string               `json:"projectId" binding:"required"`
		Description string               `json:"description"`
		Tags        []string             `json:"tags"`
		Visibility  models.DocVisibility `json:"visibility"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	pid, err := parseObjectID(body.ProjectID)
	if err != nil {
		BadRequest(c, "invalid projectId")
		return
	}

	vis := body.Visibility
	if vis == "" {
		vis = models.VisTeam
	}

	doc := &models.Document{
		Title:       body.Title,
		Content:     body.Content,
		ProjectID:   pid,
		AuthorID:    userID,
		Description: body.Description,
		Tags:        body.Tags,
		Visibility:  vis,
		Status:      models.DocDraft,
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.docs.Create(ctx, doc); err != nil {
		ServerError(c, "failed to create document")
		return
	}

	repository.NotifyProjectMembers(pid, userID, models.NotifNewDocument,
		"새 문서가 등록되었습니다",
		"[문서] "+doc.Title,
		"/workspace/"+pid.Hex()+"/docs",
	)

	Created(c, "document created successfully", doc)
}

func (h *DocumentHandler) Get(c *gin.Context) {
	id, err := parseObjectID(c.Param("docId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	doc, err := h.docs.FindByID(ctx, id)
	if err != nil {
		NotFound(c, "document not found")
		return
	}

	go h.docs.IncrementViewCount(context.Background(), id)

	OK(c, "document fetched successfully", doc)
}

func (h *DocumentHandler) Update(c *gin.Context) {
	id, err := parseObjectID(c.Param("docId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	userID, _ := parseObjectID(auth.GetUserID(c))

	var body struct {
		Title             string               `json:"title"`
		Content           string               `json:"content"`
		Description       string               `json:"description"`
		Tags              []string             `json:"tags"`
		Visibility        models.DocVisibility `json:"visibility"`
		Status            models.DocStatus     `json:"status"`
		ChangeDescription string               `json:"changeDescription"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	existing, err := h.docs.FindByID(ctx, id)
	if err != nil {
		NotFound(c, "document not found")
		return
	}

	if body.Content != "" && body.Content != existing.Content {
		history := &models.DocumentHistory{
			DocumentID:        id,
			Content:           existing.Content,
			EditedBy:          userID,
			ChangeDescription: body.ChangeDescription,
			Version:           existing.Version,
		}
		h.docs.SaveHistory(ctx, history)
	}

	update := bson.M{"lastEditedBy": userID}
	if body.Title != "" {
		update["title"] = body.Title
	}
	if body.Content != "" {
		update["content"] = body.Content
	}
	if body.Description != "" {
		update["description"] = body.Description
	}
	if body.Tags != nil {
		update["tags"] = body.Tags
	}
	if body.Visibility != "" {
		update["visibility"] = body.Visibility
	}
	if body.Status != "" {
		update["status"] = body.Status
		if body.Status == models.DocPublished {
			now := time.Now()
			update["publishedAt"] = now
		}
	}

	if err := h.docs.Update(ctx, id, update); err != nil {
		ServerError(c, "update failed")
		return
	}

	doc, _ := h.docs.FindByID(ctx, id)
	OK(c, "document updated successfully", doc)
}

func (h *DocumentHandler) Delete(c *gin.Context) {
	id, err := parseObjectID(c.Param("docId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.docs.Update(ctx, id, bson.M{"status": models.DocArchived}); err != nil {
		ServerError(c, "delete failed")
		return
	}

	OK(c, "document deleted successfully", nil)
}

func (h *DocumentHandler) GetVersions(c *gin.Context) {
	id, err := parseObjectID(c.Param("docId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	history, err := h.docs.GetHistory(ctx, id)
	if err != nil {
		ServerError(c, "failed to get history")
		return
	}

	if history == nil {
		history = []models.DocumentHistory{}
	}
	OK(c, "version history fetched successfully", history)
}

func (h *DocumentHandler) Search(c *gin.Context) {
	q := c.Query("q")
	if q == "" {
		BadRequest(c, "query parameter 'q' is required")
		return
	}

	var pid *primitive.ObjectID
	if projectID := c.Query("projectId"); projectID != "" {
		id, err := parseObjectID(projectID)
		if err == nil {
			pid = &id
		}
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	docs, err := h.docs.Search(ctx, q, pid)
	if err != nil {
		ServerError(c, "search failed")
		return
	}

	if docs == nil {
		docs = []models.Document{}
	}
	OK(c, "search results", docs)
}

// keep net/http imported
var _ = http.StatusOK
