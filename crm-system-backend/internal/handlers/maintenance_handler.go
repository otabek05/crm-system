package handlers

import (
	"context"
	"net/http"
	"time"

	"crm-system-backend/internal/auth"
	"crm-system-backend/internal/hub"
	"crm-system-backend/internal/models"
	"crm-system-backend/internal/repository"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

var wsUpgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true },
}

type MaintenanceHandler struct {
	repo  *repository.MaintenanceRepo
	files *repository.FileRepo
}

func NewMaintenanceHandler() *MaintenanceHandler {
	return &MaintenanceHandler{repo: &repository.MaintenanceRepo{}, files: &repository.FileRepo{}}
}

func (h *MaintenanceHandler) List(c *gin.Context) {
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

	items, err := h.repo.FindByProject(ctx, pid, c.Query("status"))
	if err != nil {
		ServerError(c, "failed to fetch maintenance items")
		return
	}

	if items == nil {
		items = []models.Maintenance{}
	}
	OK(c, "maintenance items fetched successfully", items)
}

func (h *MaintenanceHandler) Create(c *gin.Context) {
	userID, err := parseObjectID(auth.GetUserID(c))
	if err != nil {
		BadRequest(c, "invalid user")
		return
	}

	var body struct {
		Title      string `json:"title" binding:"required"`
		Content    string `json:"content"`
		ProjectID  string `json:"projectId" binding:"required"`
		AssignedTo string `json:"assignedTo"`
		Tags       []string `json:"tags"`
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

	item := &models.Maintenance{
		Title:     body.Title,
		Content:   body.Content,
		ProjectID: pid,
		CreatedBy: userID,
		Status:    models.MaintenanceOpen,
		Tags:      body.Tags,
	}

	if body.AssignedTo != "" {
		if aid, err := parseObjectID(body.AssignedTo); err == nil {
			item.AssignedTo = &aid
		}
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.repo.Create(ctx, item); err != nil {
		ServerError(c, "failed to create maintenance item")
		return
	}

	repository.NotifyProjectMembers(pid, userID, models.NotifNewIssue,
		"새 유지보수 이슈가 등록되었습니다",
		"[이슈] "+item.Title,
		"/workspace/"+pid.Hex()+"/maintenance",
	)

	Created(c, "maintenance item created successfully", item)
}

func (h *MaintenanceHandler) Get(c *gin.Context) {
	id, err := parseObjectID(c.Param("maintenanceId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	item, err := h.repo.FindByID(ctx, id)
	if err != nil {
		NotFound(c, "maintenance item not found")
		return
	}

	OK(c, "maintenance item fetched successfully", item)
}

func (h *MaintenanceHandler) Update(c *gin.Context) {
	id, err := parseObjectID(c.Param("maintenanceId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	userID, _ := parseObjectID(auth.GetUserID(c))
	userRole, _ := c.Get(auth.UserRoleKey)

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	existing, err := h.repo.FindByID(ctx, id)
	if err != nil {
		NotFound(c, "maintenance item not found")
		return
	}

	// Only admin or the assigned/creator employee can edit
	if userRole != "admin" && existing.CreatedBy != userID {
		if existing.AssignedTo == nil || *existing.AssignedTo != userID {
			Forbidden(c, "permission denied")
			return
		}
	}

	var body struct {
		Title      string                    `json:"title"`
		Content    string                    `json:"content"`
		Status     models.MaintenanceStatus  `json:"status"`
		AssignedTo string                    `json:"assignedTo"`
		Tags       []string                  `json:"tags"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	update := bson.M{}
	if body.Title != "" {
		update["title"] = body.Title
	}
	if body.Content != "" {
		update["content"] = body.Content
	}
	if body.Status != "" {
		update["status"] = body.Status
	}
	if body.Tags != nil {
		update["tags"] = body.Tags
	}
	if body.AssignedTo != "" {
		if aid, err := parseObjectID(body.AssignedTo); err == nil {
			update["assignedTo"] = aid
		}
	} else if body.AssignedTo == "" && c.Request.ContentLength > 0 {
		update["assignedTo"] = primitive.NilObjectID
	}

	if err := h.repo.Update(ctx, id, update); err != nil {
		ServerError(c, "update failed")
		return
	}

	item, _ := h.repo.FindByID(ctx, id)

	// Notify new assignee
	if body.AssignedTo != "" {
		if aid, err := parseObjectID(body.AssignedTo); err == nil {
			if existing.AssignedTo == nil || *existing.AssignedTo != aid {
				repository.NotifyUsers([]primitive.ObjectID{aid}, models.NotifNewIssue,
					"유지보수 이슈 할당",
					"'"+item.Title+"' 이슈가 회원님에게 할당되었습니다.",
					"/workspace/"+item.ProjectID.Hex()+"/maintenance",
				)
			}
		}
	}

	OK(c, "maintenance item updated successfully", item)
}

func (h *MaintenanceHandler) Delete(c *gin.Context) {
	id, err := parseObjectID(c.Param("maintenanceId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	userID, _ := parseObjectID(auth.GetUserID(c))
	userRole, _ := c.Get(auth.UserRoleKey)

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	item, err := h.repo.FindByID(ctx, id)
	if err != nil {
		NotFound(c, "maintenance item not found")
		return
	}

	if userRole != "admin" && item.CreatedBy != userID {
		Forbidden(c, "permission denied")
		return
	}

	if err := h.repo.Delete(ctx, id); err != nil {
		ServerError(c, "delete failed")
		return
	}

	OK(c, "maintenance item deleted successfully", nil)
}

func (h *MaintenanceHandler) AddComment(c *gin.Context) {
	maintenanceID, err := parseObjectID(c.Param("maintenanceId"))
	if err != nil {
		BadRequest(c, "invalid maintenance id")
		return
	}

	userID, _ := parseObjectID(auth.GetUserID(c))

	var body struct {
		Text string `json:"text" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	comment := models.MaintenanceComment{
		UserID: userID,
		Text:   body.Text,
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	comment.ID = primitive.NewObjectID()
	comment.CreatedAt = time.Now()

	if err := h.repo.AddComment(ctx, maintenanceID, comment); err != nil {
		ServerError(c, "failed to add comment")
		return
	}

	// Broadcast via WebSocket to all viewers of this issue
	go hub.Global.Broadcast(maintenanceID.Hex(), map[string]any{
		"type":    "comment",
		"comment": comment,
	})

	if item, err2 := h.repo.FindByID(ctx, maintenanceID); err2 == nil {
		repository.NotifyProjectMembers(item.ProjectID, userID, models.NotifIssueComment,
			"유지보수 이슈에 새 댓글이 달렸습니다",
			"[이슈] "+item.Title+": "+body.Text,
			"/workspace/"+item.ProjectID.Hex()+"/maintenance",
		)
	}

	Created(c, "comment added successfully", comment)
}

// WebSocket — real-time comment feed for an issue
func (h *MaintenanceHandler) WS(c *gin.Context) {
	id := c.Param("maintenanceId")
	conn, err := wsUpgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		return
	}
	hub.ServeClient(id, conn)
}

// UpdateReviewers — replace reviewer list
func (h *MaintenanceHandler) UpdateReviewers(c *gin.Context) {
	id, err := parseObjectID(c.Param("maintenanceId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	var body struct {
		Reviewers []string `json:"reviewers"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	ids := make([]primitive.ObjectID, 0, len(body.Reviewers))
	for _, r := range body.Reviewers {
		if oid, err := parseObjectID(r); err == nil {
			ids = append(ids, oid)
		}
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.repo.Update(ctx, id, bson.M{"reviewers": ids}); err != nil {
		ServerError(c, "update failed")
		return
	}

	item, _ := h.repo.FindByID(ctx, id)
	OK(c, "reviewers updated", item)
}

// AttachFile — attach an already-uploaded file to an issue
func (h *MaintenanceHandler) AttachFile(c *gin.Context) {
	id, err := parseObjectID(c.Param("maintenanceId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	var body struct {
		FileID string `json:"fileId" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	fid, err := parseObjectID(body.FileID)
	if err != nil {
		BadRequest(c, "invalid fileId")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	_, err2 := repository.Col("maintenance").UpdateOne(ctx,
		bson.M{"_id": id},
		bson.M{"$addToSet": bson.M{"attachedFiles": fid}, "$set": bson.M{"updatedAt": time.Now()}},
	)
	if err2 != nil {
		ServerError(c, "attach failed")
		return
	}

	item, _ := h.repo.FindByID(ctx, id)
	OK(c, "file attached", item)
}

// ListFiles — list files attached to an issue
func (h *MaintenanceHandler) ListFiles(c *gin.Context) {
	id, err := parseObjectID(c.Param("maintenanceId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	item, err := h.repo.FindByID(ctx, id)
	if err != nil {
		NotFound(c, "not found")
		return
	}

	files := make([]models.FileResponse, 0)
	for _, fid := range item.AttachedFiles {
		f, err := h.files.FindByID(ctx, fid)
		if err != nil {
			continue
		}
		files = append(files, toFileResponse(f, c))
	}
	OK(c, "files fetched", files)
}

func toFileResponse(f *models.File, c *gin.Context) models.FileResponse {
	scheme := "http"
	if c.Request.TLS != nil {
		scheme = "https"
	}
	host := c.Request.Host
	if host == "" {
		host = "localhost:8080"
	}
	base := scheme + "://" + host
	return models.FileResponse{
		ID:           f.ID,
		Filename:     f.Filename,
		OriginalName: f.OriginalName,
		MimeType:     f.MimeType,
		Size:         f.Size,
		FileType:     f.FileType,
		URL:          base + "/media/" + f.ID.Hex(),
		DownloadURL:  base + "/api/v1/files/" + f.ID.Hex() + "/download",
		UploadedBy:   f.UploadedBy,
		CreatedAt:    f.CreatedAt,
	}
}
