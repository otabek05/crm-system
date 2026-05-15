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

var _ = repository.Col // keep import used

type ReportHandler struct {
	reports *repository.ReportRepo
}

func NewReportHandler() *ReportHandler {
	return &ReportHandler{reports: &repository.ReportRepo{}}
}

func (h *ReportHandler) List(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	period := c.Query("period")
	var reports []models.Report
	var err error

	switch {
	case c.Query("projectId") != "":
		pid, e := parseObjectID(c.Query("projectId"))
		if e != nil {
			BadRequest(c, "invalid projectId")
			return
		}
		reports, err = h.reports.FindByProject(ctx, pid, period)

	case c.Query("authorId") != "":
		// filter by a specific employee (admin viewing someone else's reports)
		aid, e := parseObjectID(c.Query("authorId"))
		if e != nil {
			BadRequest(c, "invalid authorId")
			return
		}
		reports, err = h.reports.FindByAuthor(ctx, aid, period)

	default:
		// No filter: admins see all, others see their own
		userRole, _ := c.Get(auth.UserRoleKey)
		if userRole == string(models.RoleAdmin) {
			reports, err = h.reports.FindAll(ctx, period)
		} else {
			userID, e := parseObjectID(auth.GetUserID(c))
			if e != nil {
				BadRequest(c, "invalid user")
				return
			}
			reports, err = h.reports.FindByAuthor(ctx, userID, period)
		}
	}

	if err != nil {
		ServerError(c, "failed to fetch reports")
		return
	}
	if reports == nil {
		reports = []models.Report{}
	}
	OK(c, "reports fetched successfully", reports)
}

func (h *ReportHandler) Create(c *gin.Context) {
	userID, err := parseObjectID(auth.GetUserID(c))
	if err != nil {
		BadRequest(c, "invalid user")
		return
	}

	var body struct {
		Title     string              `json:"title" binding:"required"`
		Content   string              `json:"content"`
		ProjectID string              `json:"projectId"`
		Period    models.ReportPeriod `json:"period"`
		WeekStart *time.Time          `json:"weekStart"`
		WeekEnd   *time.Time          `json:"weekEnd"`
		Tags      []string            `json:"tags"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	period := body.Period
	if period == "" {
		period = models.ReportWeekly
	}

	report := &models.Report{
		Title:     body.Title,
		Content:   body.Content,
		AuthorID:  userID,
		Period:    period,
		WeekStart: body.WeekStart,
		WeekEnd:   body.WeekEnd,
		Tags:      body.Tags,
	}
	if body.ProjectID != "" {
		if pid, err := parseObjectID(body.ProjectID); err == nil {
			report.ProjectID = &pid
		}
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.reports.Create(ctx, report); err != nil {
		ServerError(c, "failed to create report")
		return
	}

	Created(c, "report created successfully", report)
}

func (h *ReportHandler) Get(c *gin.Context) {
	id, err := parseObjectID(c.Param("reportId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	report, err := h.reports.FindByID(ctx, id)
	if err != nil {
		NotFound(c, "report not found")
		return
	}

	OK(c, "report fetched successfully", report)
}

func (h *ReportHandler) Update(c *gin.Context) {
	id, err := parseObjectID(c.Param("reportId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	var body struct {
		Title   string   `json:"title"`
		Content string   `json:"content"`
		Tags    []string `json:"tags"`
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
	if body.Tags != nil {
		update["tags"] = body.Tags
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.reports.Update(ctx, id, update); err != nil {
		ServerError(c, "update failed")
		return
	}

	report, _ := h.reports.FindByID(ctx, id)
	OK(c, "report updated successfully", report)
}

func (h *ReportHandler) Delete(c *gin.Context) {
	id, err := parseObjectID(c.Param("reportId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.reports.Delete(ctx, id); err != nil {
		ServerError(c, "delete failed")
		return
	}

	OK(c, "report deleted successfully", nil)
}
