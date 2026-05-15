package handlers

import (
	"context"
	"time"

	"crm-system-backend/internal/auth"
	"crm-system-backend/internal/models"
	"crm-system-backend/internal/repository"

	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson"
)

type ReportTemplateHandler struct {
	repo *repository.ReportTemplateRepo
}

func NewReportTemplateHandler() *ReportTemplateHandler {
	return &ReportTemplateHandler{repo: &repository.ReportTemplateRepo{}}
}

func (h *ReportTemplateHandler) List(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	templates, err := h.repo.FindAll(ctx)
	if err != nil {
		ServerError(c, "failed to fetch templates")
		return
	}
	if templates == nil {
		templates = []models.ReportTemplate{}
	}
	OK(c, "templates fetched", templates)
}

func (h *ReportTemplateHandler) Create(c *gin.Context) {
	userID, err := parseObjectID(auth.GetUserID(c))
	if err != nil {
		BadRequest(c, "invalid user")
		return
	}

	var body struct {
		Name    string `json:"name" binding:"required"`
		Icon    string `json:"icon"`
		Desc    string `json:"desc"`
		Content string `json:"content" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	t := &models.ReportTemplate{
		Name:      body.Name,
		Icon:      body.Icon,
		Desc:      body.Desc,
		Content:   body.Content,
		CreatedBy: userID,
	}
	if t.Icon == "" {
		t.Icon = ""
	}

	if err := h.repo.Create(ctx, t); err != nil {
		ServerError(c, "failed to create template")
		return
	}

	Created(c, "template created", t)
}

func (h *ReportTemplateHandler) Update(c *gin.Context) {
	id, err := parseObjectID(c.Param("id"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}
	ctx0, cancel0 := context.WithTimeout(c, 5*time.Second)
	if existing, e := h.repo.FindByID(ctx0, id); e == nil && existing.IsDefault {
		cancel0()
		Forbidden(c, "기본 템플릿은 수정할 수 없습니다")
		return
	}
	cancel0()

	var body struct {
		Name    string `json:"name"`
		Icon    string `json:"icon"`
		Desc    string `json:"desc"`
		Content string `json:"content"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	update := bson.M{}
	if body.Name != "" {
		update["name"] = body.Name
	}
	if body.Icon != "" {
		update["icon"] = body.Icon
	}
	if body.Desc != "" {
		update["desc"] = body.Desc
	}
	if body.Content != "" {
		update["content"] = body.Content
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.repo.Update(ctx, id, update); err != nil {
		ServerError(c, "update failed")
		return
	}

	t, _ := h.repo.FindByID(ctx, id)
	OK(c, "template updated", t)
}

func (h *ReportTemplateHandler) Delete(c *gin.Context) {
	id, err := parseObjectID(c.Param("id"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	existing, e := h.repo.FindByID(ctx, id)
	if e != nil {
		NotFound(c, "template not found")
		return
	}
	if existing.IsDefault {
		Forbidden(c, "기본 템플릿은 삭제할 수 없습니다")
		return
	}

	if err := h.repo.Delete(ctx, id); err != nil {
		ServerError(c, "delete failed")
		return
	}
	OK(c, "template deleted", nil)
}
