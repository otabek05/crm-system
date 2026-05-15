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

type IssueHandler struct {
	repo *repository.IssueRepo
}

func NewIssueHandler() *IssueHandler {
	return &IssueHandler{repo: &repository.IssueRepo{}}
}

func (h *IssueHandler) List(c *gin.Context) {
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

	issues, err := h.repo.FindByProject(ctx, pid, c.Query("status"), c.Query("priority"))
	if err != nil {
		ServerError(c, "failed to fetch issues")
		return
	}

	if issues == nil {
		issues = []models.Issue{}
	}
	OK(c, "issues fetched successfully", issues)
}

func (h *IssueHandler) Create(c *gin.Context) {
	userID, err := parseObjectID(auth.GetUserID(c))
	if err != nil {
		BadRequest(c, "invalid user")
		return
	}

	var body struct {
		Title       string              `json:"title" binding:"required"`
		Description string              `json:"description"`
		ProjectID   string              `json:"projectId" binding:"required"`
		Priority    models.TaskPriority `json:"priority"`
		AssignedTo  string              `json:"assignedTo"`
		Tags        []string            `json:"tags"`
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

	priority := body.Priority
	if priority == "" {
		priority = models.PriorityMedium
	}

	issue := &models.Issue{
		Title:       body.Title,
		Description: body.Description,
		ProjectID:   pid,
		CreatedBy:   userID,
		Status:      models.IssueOpen,
		Priority:    priority,
		Tags:        body.Tags,
	}

	if body.AssignedTo != "" {
		if aid, err := parseObjectID(body.AssignedTo); err == nil {
			issue.AssignedTo = &aid
		}
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.repo.Create(ctx, issue); err != nil {
		ServerError(c, "failed to create issue")
		return
	}

	Created(c, "issue created successfully", issue)
}

func (h *IssueHandler) Get(c *gin.Context) {
	id, err := parseObjectID(c.Param("issueId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	issue, err := h.repo.FindByID(ctx, id)
	if err != nil {
		NotFound(c, "issue not found")
		return
	}

	OK(c, "issue fetched successfully", issue)
}

func (h *IssueHandler) Update(c *gin.Context) {
	id, err := parseObjectID(c.Param("issueId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	var body struct {
		Title       string              `json:"title"`
		Description string              `json:"description"`
		Status      models.IssueStatus  `json:"status"`
		Priority    models.TaskPriority `json:"priority"`
		AssignedTo  string              `json:"assignedTo"`
		Tags        []string            `json:"tags"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	update := bson.M{}
	if body.Title != "" {
		update["title"] = body.Title
	}
	if body.Description != "" {
		update["description"] = body.Description
	}
	if body.Status != "" {
		update["status"] = body.Status
	}
	if body.Priority != "" {
		update["priority"] = body.Priority
	}
	if body.Tags != nil {
		update["tags"] = body.Tags
	}
	if body.AssignedTo != "" {
		if aid, err := parseObjectID(body.AssignedTo); err == nil {
			update["assignedTo"] = aid
		}
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.repo.Update(ctx, id, update); err != nil {
		ServerError(c, "update failed")
		return
	}

	issue, _ := h.repo.FindByID(ctx, id)
	OK(c, "issue updated successfully", issue)
}

func (h *IssueHandler) Delete(c *gin.Context) {
	id, err := parseObjectID(c.Param("issueId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	userID, _ := parseObjectID(auth.GetUserID(c))
	userRole, _ := c.Get(auth.UserRoleKey)

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	issue, err := h.repo.FindByID(ctx, id)
	if err != nil {
		NotFound(c, "issue not found")
		return
	}

	if userRole != "admin" && issue.CreatedBy != userID {
		Forbidden(c, "permission denied")
		return
	}

	if err := h.repo.Delete(ctx, id); err != nil {
		ServerError(c, "delete failed")
		return
	}

	OK(c, "issue deleted successfully", nil)
}

func (h *IssueHandler) RequestReview(c *gin.Context) {
	issueID, err := parseObjectID(c.Param("issueId"))
	if err != nil {
		BadRequest(c, "invalid issue id")
		return
	}

	var body struct {
		ReviewerID string `json:"reviewerId" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	reviewerID, err := parseObjectID(body.ReviewerID)
	if err != nil {
		BadRequest(c, "invalid reviewerId")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	update := bson.M{
		"reviewedBy":   reviewerID,
		"reviewStatus": models.IssueReviewPending,
		"reviewNote":   "",
	}
	if err := h.repo.Update(ctx, issueID, update); err != nil {
		ServerError(c, "failed to assign reviewer")
		return
	}

	issue, _ := h.repo.FindByID(ctx, issueID)
	OK(c, "reviewer assigned successfully", issue)
}

func (h *IssueHandler) SubmitReview(c *gin.Context) {
	issueID, err := parseObjectID(c.Param("issueId"))
	if err != nil {
		BadRequest(c, "invalid issue id")
		return
	}

	userID, _ := parseObjectID(auth.GetUserID(c))

	var body struct {
		Action string `json:"action" binding:"required"` // "approve" | "request-changes"
		Note   string `json:"note"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	issue, err := h.repo.FindByID(ctx, issueID)
	if err != nil {
		NotFound(c, "issue not found")
		return
	}

	if issue.ReviewedBy == nil || *issue.ReviewedBy != userID {
		Forbidden(c, "only the assigned reviewer can submit a review")
		return
	}

	update := bson.M{"reviewNote": body.Note}
	switch body.Action {
	case "approve":
		update["reviewStatus"] = models.IssueReviewApproved
		update["status"] = models.IssueResolved
	case "request-changes":
		update["reviewStatus"] = models.IssueReviewChangesRequested
		update["status"] = models.IssueOpen
	default:
		BadRequest(c, "action must be 'approve' or 'request-changes'")
		return
	}

	if err := h.repo.Update(ctx, issueID, update); err != nil {
		ServerError(c, "failed to submit review")
		return
	}

	updated, _ := h.repo.FindByID(ctx, issueID)
	OK(c, "review submitted successfully", updated)
}

func (h *IssueHandler) AddComment(c *gin.Context) {
	issueID, err := parseObjectID(c.Param("issueId"))
	if err != nil {
		BadRequest(c, "invalid issue id")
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

	comment := models.IssueComment{
		UserID: userID,
		Text:   body.Text,
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.repo.AddComment(ctx, issueID, comment); err != nil {
		ServerError(c, "failed to add comment")
		return
	}

	Created(c, "comment added successfully", nil)
}
