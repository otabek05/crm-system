package handlers

import (
	"context"
	"time"

	"crm-system-backend/config"
	"crm-system-backend/internal/auth"
	"crm-system-backend/internal/email"
	"crm-system-backend/internal/models"
	"crm-system-backend/internal/repository"

	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type TaskHandler struct {
	tasks    *repository.TaskRepo
	users    *repository.UserRepo
	projects *repository.ProjectRepo
}

func NewTaskHandler() *TaskHandler {
	return &TaskHandler{
		tasks:    &repository.TaskRepo{},
		users:    &repository.UserRepo{},
		projects: &repository.ProjectRepo{},
	}
}

func (h *TaskHandler) userName(id primitive.ObjectID) string {
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	u, err := h.users.FindByID(ctx, id)
	if err != nil || u == nil {
		return "알 수 없음"
	}
	return u.Name
}

func (h *TaskHandler) emailMap(ids []primitive.ObjectID) map[primitive.ObjectID]string {
	if len(ids) == 0 {
		return nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	users, err := h.users.FindByIDs(ctx, ids)
	if err != nil {
		return nil
	}
	m := make(map[primitive.ObjectID]string, len(users))
	for _, u := range users {
		m[u.ID] = u.Email
	}
	return m
}

func taskURL(projectID primitive.ObjectID) string {
	base := ""
	if config.App != nil {
		base = config.App.AppURL
	}
	return base + "/workspace/" + projectID.Hex() + "/tasks"
}

func priorityLabel(p models.TaskPriority) string {
	switch p {
	case models.PriorityCritical:
		return "긴급"
	case models.PriorityHigh:
		return "높음"
	case models.PriorityMedium:
		return "보통"
	default:
		return "낮음"
	}
}

func (h *TaskHandler) projectName(projectID primitive.ObjectID) string {
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	p, err := h.projects.FindByID(ctx, projectID)
	if err != nil || p == nil {
		return ""
	}
	return p.Name
}

func taskMeta(task *models.Task, projectName string) []email.MetaRow {
	rows := []email.MetaRow{}
	if projectName != "" {
		rows = append(rows, email.MetaRow{Label: "프로젝트", Value: projectName})
	}
	rows = append(rows, email.MetaRow{Label: "우선순위", Value: priorityLabel(task.Priority)})
	if task.DueDate != nil {
		rows = append(rows, email.MetaRow{Label: "마감일", Value: task.DueDate.Format("2006-01-02")})
	}
	return rows
}

func (h *TaskHandler) List(c *gin.Context) {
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

	tasks, err := h.tasks.FindByProject(ctx, pid, c.Query("status"), c.Query("assignee"))
	if err != nil {
		ServerError(c, "failed to fetch tasks")
		return
	}

	if tasks == nil {
		tasks = []models.Task{}
	}
	OK(c, "tasks fetched successfully", tasks)
}

func (h *TaskHandler) Create(c *gin.Context) {
	userID, err := parseObjectID(auth.GetUserID(c))
	if err != nil {
		BadRequest(c, "invalid user")
		return
	}

	var body struct {
		Title          string              `json:"title" binding:"required"`
		Description    string              `json:"description"`
		ProjectID      string              `json:"projectId" binding:"required"`
		Priority       models.TaskPriority `json:"priority"`
		DueDate        *time.Time          `json:"dueDate"`
		AssignedTo     []string            `json:"assignedTo"`
		Tags           []string            `json:"tags"`
		EstimatedHours float64             `json:"estimatedHours"`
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

	assignedTo := make([]primitive.ObjectID, 0)
	for _, a := range body.AssignedTo {
		if id, err := parseObjectID(a); err == nil {
			assignedTo = append(assignedTo, id)
		}
	}

	task := &models.Task{
		Title:          body.Title,
		Description:    body.Description,
		ProjectID:      pid,
		CreatedBy:      userID,
		AssignedTo:     assignedTo,
		Status:         models.TaskTodo,
		Priority:       priority,
		DueDate:        body.DueDate,
		Tags:           body.Tags,
		EstimatedHours: body.EstimatedHours,
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	task.Number = h.tasks.NextNumber(ctx, pid)

	if err := h.tasks.Create(ctx, task); err != nil {
		ServerError(c, "failed to create task")
		return
	}

	projName := h.projectName(pid)
	actionURL := "/workspace/" + pid.Hex() + "/tasks"
	repository.NotifyProjectMembers(pid, userID, models.NotifNewTask,
		"새 작업이 생성되었습니다",
		"[작업] "+task.Title,
		actionURL,
	)
	if len(assignedTo) > 0 {
		repository.NotifyUsers(assignedTo, models.NotifTaskAssigned,
			"작업이 할당되었습니다",
			"'"+task.Title+"' 작업이 회원님에게 할당되었습니다.",
			actionURL,
		)
		creatorName := h.userName(userID)
		tURL := taskURL(pid)
		meta := taskMeta(task, projName)
		em := h.emailMap(assignedTo)
		for _, id := range assignedTo {
			if addr := em[id]; addr != "" {
				email.TaskAssigned(addr, task.Title, creatorName, tURL, meta...)
			}
		}
	}

	Created(c, "task created successfully", task)
}

func (h *TaskHandler) Get(c *gin.Context) {
	id, err := parseObjectID(c.Param("taskId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	task, err := h.tasks.FindByID(ctx, id)
	if err != nil {
		NotFound(c, "task not found")
		return
	}

	OK(c, "task fetched successfully", task)
}

func (h *TaskHandler) Update(c *gin.Context) {
	id, err := parseObjectID(c.Param("taskId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	userID, _ := parseObjectID(auth.GetUserID(c))

	var body struct {
		Title          string              `json:"title"`
		Description    string              `json:"description"`
		Status         models.TaskStatus   `json:"status"`
		Priority       models.TaskPriority `json:"priority"`
		DueDate        *time.Time          `json:"dueDate"`
		AssignedTo     []string            `json:"assignedTo"`
		Tags           []string            `json:"tags"`
		EstimatedHours *float64            `json:"estimatedHours"`
		ActualHours    *float64            `json:"actualHours"`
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
	if body.DueDate != nil {
		update["dueDate"] = body.DueDate
	}
	if body.Tags != nil {
		update["tags"] = body.Tags
	}
	if body.EstimatedHours != nil {
		update["estimatedHours"] = *body.EstimatedHours
	}
	if body.ActualHours != nil {
		update["actualHours"] = *body.ActualHours
	}
	var newAssignees []primitive.ObjectID
	if body.AssignedTo != nil {
		ids := make([]primitive.ObjectID, 0)
		for _, a := range body.AssignedTo {
			if oid, err := parseObjectID(a); err == nil {
				ids = append(ids, oid)
			}
		}
		update["assignedTo"] = ids
		newAssignees = ids
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	existingTask, _ := h.tasks.FindByID(ctx, id)

	if err := h.tasks.Update(ctx, id, update); err != nil {
		ServerError(c, "update failed")
		return
	}

	if body.Status != "" && existingTask != nil && existingTask.Status != body.Status {
		h.tasks.PushActivity(ctx, id, models.ActivityEvent{
			Type:       models.ActivityStatusChanged,
			UserID:     userID,
			FromStatus: string(existingTask.Status),
			ToStatus:   string(body.Status),
		})
	}

	task, _ := h.tasks.FindByID(ctx, id)

	if len(newAssignees) > 0 && existingTask != nil {
		prevSet := make(map[primitive.ObjectID]bool)
		for _, a := range existingTask.AssignedTo {
			prevSet[a] = true
		}
		added := make([]primitive.ObjectID, 0)
		for _, a := range newAssignees {
			if !prevSet[a] {
				added = append(added, a)
			}
		}
		if len(added) > 0 {
			repository.NotifyUsers(added, models.NotifTaskAssigned,
				"작업이 할당되었습니다",
				"'"+task.Title+"' 작업이 회원님에게 할당되었습니다.",
				"/workspace/"+task.ProjectID.Hex()+"/tasks",
			)
			assignerName := h.userName(userID)
			tURL := taskURL(task.ProjectID)
			meta := taskMeta(task, h.projectName(task.ProjectID))
			em := h.emailMap(added)
			for _, id := range added {
				if addr := em[id]; addr != "" {
					email.TaskAssigned(addr, task.Title, assignerName, tURL, meta...)
				}
			}
		}
	}

	OK(c, "task updated successfully", task)
}

func (h *TaskHandler) Delete(c *gin.Context) {
	id, err := parseObjectID(c.Param("taskId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	userID, _ := parseObjectID(auth.GetUserID(c))
	userRole, _ := c.Get(auth.UserRoleKey)

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	task, err := h.tasks.FindByID(ctx, id)
	if err != nil {
		NotFound(c, "task not found")
		return
	}

	if userRole != "admin" && task.CreatedBy != userID {
		Forbidden(c, "you can only delete your own tasks")
		return
	}

	if err := h.tasks.Delete(ctx, id); err != nil {
		ServerError(c, "delete failed")
		return
	}

	OK(c, "task deleted successfully", nil)
}

func (h *TaskHandler) AddComment(c *gin.Context) {
	taskID, err := parseObjectID(c.Param("taskId"))
	if err != nil {
		BadRequest(c, "invalid task id")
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

	comment := models.TaskComment{
		UserID: userID,
		Text:   body.Text,
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.tasks.AddComment(ctx, taskID, comment); err != nil {
		ServerError(c, "failed to add comment")
		return
	}

	Created(c, "comment added successfully", nil)
}

// DeleteComment removes a specific comment from a task.
func (h *TaskHandler) DeleteComment(c *gin.Context) {
	taskID, err := parseObjectID(c.Param("taskId"))
	if err != nil {
		BadRequest(c, "invalid task id")
		return
	}
	commentID, err := parseObjectID(c.Param("commentId"))
	if err != nil {
		BadRequest(c, "invalid comment id")
		return
	}

	userID, _ := parseObjectID(auth.GetUserID(c))
	userRole, _ := c.Get(auth.UserRoleKey)

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	task, err := h.tasks.FindByID(ctx, taskID)
	if err != nil {
		NotFound(c, "task not found")
		return
	}

	var found bool
	for _, cmt := range task.Comments {
		if cmt.ID == commentID {
			if userRole != "admin" && cmt.UserID != userID {
				Forbidden(c, "cannot delete another user's comment")
				return
			}
			found = true
			break
		}
	}
	if !found {
		NotFound(c, "comment not found")
		return
	}

	if err := h.tasks.DeleteComment(ctx, taskID, commentID); err != nil {
		ServerError(c, "delete failed")
		return
	}
	OK(c, "comment deleted", nil)
}

// UpdateChecklist replaces the checklist for a task.
func (h *TaskHandler) UpdateChecklist(c *gin.Context) {
	taskID, err := parseObjectID(c.Param("taskId"))
	if err != nil {
		BadRequest(c, "invalid task id")
		return
	}

	var body struct {
		Items []struct {
			ID   string `json:"id"`
			Text string `json:"text"`
			Done bool   `json:"done"`
		} `json:"items"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	items := make([]models.ChecklistItem, 0, len(body.Items))
	for _, it := range body.Items {
		ci := models.ChecklistItem{Text: it.Text, Done: it.Done}
		if oid, e := parseObjectID(it.ID); e == nil {
			ci.ID = oid
		} else {
			ci.ID = primitive.NewObjectID()
		}
		items = append(items, ci)
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.tasks.Update(ctx, taskID, bson.M{"checklist": items}); err != nil {
		ServerError(c, "update failed")
		return
	}

	task, _ := h.tasks.FindByID(ctx, taskID)
	OK(c, "checklist updated", task)
}

// RequestReview moves a task to "review" and records the request.
func (h *TaskHandler) RequestReview(c *gin.Context) {
	taskID, err := parseObjectID(c.Param("taskId"))
	if err != nil {
		BadRequest(c, "invalid task id")
		return
	}
	userID, _ := parseObjectID(auth.GetUserID(c))

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	task, err := h.tasks.FindByID(ctx, taskID)
	if err != nil {
		NotFound(c, "task not found")
		return
	}

	req := models.ReviewRequest{
		ID:          primitive.NewObjectID(),
		RequestedBy: userID,
		RequestedAt: time.Now(),
		Status:      models.ReviewPending,
	}

	if err := h.tasks.PushReviewRequest(ctx, taskID, req); err != nil {
		ServerError(c, "failed to request review")
		return
	}
	if err := h.tasks.Update(ctx, taskID, bson.M{"status": models.TaskReview}); err != nil {
		ServerError(c, "status update failed")
		return
	}

	h.tasks.PushActivity(ctx, taskID, models.ActivityEvent{
		Type:   models.ActivityReviewRequested,
		UserID: userID,
	})

	repository.NotifyProjectMembers(task.ProjectID, userID, models.NotifTaskAssigned,
		"검토 요청",
		"'"+task.Title+"' 작업을 검토해 주세요.",
		"/workspace/"+task.ProjectID.Hex()+"/tasks",
	)

	requesterName := h.userName(userID)
	tURL := taskURL(task.ProjectID)
	meta := taskMeta(task, h.projectName(task.ProjectID))
	em := h.emailMap(task.AssignedTo)
	for _, id := range task.AssignedTo {
		if addr := em[id]; addr != "" {
			email.ReviewRequested(addr, task.Title, requesterName, tURL, meta...)
		}
	}

	task, _ = h.tasks.FindByID(ctx, taskID)
	OK(c, "review requested", task)
}

// SubmitReview approves or requests changes on a task.
func (h *TaskHandler) SubmitReview(c *gin.Context) {
	taskID, err := parseObjectID(c.Param("taskId"))
	if err != nil {
		BadRequest(c, "invalid task id")
		return
	}
	userID, _ := parseObjectID(auth.GetUserID(c))

	var body struct {
		Decision string `json:"decision" binding:"required"` // "approved" or "changes_requested"
		Comment  string `json:"comment"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}
	if body.Decision != models.ReviewApproved && body.Decision != models.ReviewChangesRequested {
		BadRequest(c, "decision must be 'approved' or 'changes_requested'")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	task, err := h.tasks.FindByID(ctx, taskID)
	if err != nil {
		NotFound(c, "task not found")
		return
	}

	now := time.Now()
	if err := h.tasks.UpdateLatestReview(ctx, taskID, userID, body.Decision, body.Comment, now); err != nil {
		ServerError(c, "review update failed")
		return
	}

	newStatus := models.TaskReview
	if body.Decision == models.ReviewApproved {
		newStatus = models.TaskDone
	} else {
		newStatus = models.TaskInProgress
	}
	if err := h.tasks.Update(ctx, taskID, bson.M{"status": newStatus}); err != nil {
		ServerError(c, "status update failed")
		return
	}

	h.tasks.PushActivity(ctx, taskID, models.ActivityEvent{
		Type:     models.ActivityReviewSubmitted,
		UserID:   userID,
		Decision: body.Decision,
		Comment:  body.Comment,
	})

	notifyIDs := append([]primitive.ObjectID{task.CreatedBy}, task.AssignedTo...)
	msg := "'"+task.Title+"' 작업이 승인되었습니다."
	if body.Decision == models.ReviewChangesRequested {
		msg = "'"+task.Title+"' 작업에 수정이 요청되었습니다."
	}
	repository.NotifyUsers(notifyIDs, models.NotifTaskAssigned, "검토 결과", msg,
		"/workspace/"+task.ProjectID.Hex()+"/tasks",
	)

	reviewerName := h.userName(userID)
	tURL := taskURL(task.ProjectID)
	meta := taskMeta(task, h.projectName(task.ProjectID))
	em := h.emailMap(notifyIDs)
	for _, id := range notifyIDs {
		if addr := em[id]; addr != "" {
			email.ReviewSubmitted(addr, task.Title, reviewerName, body.Decision, body.Comment, tURL, meta...)
		}
	}

	task, _ = h.tasks.FindByID(ctx, taskID)
	OK(c, "review submitted", task)
}

// AttachFile adds an uploaded file to a task.
func (h *TaskHandler) AttachFile(c *gin.Context) {
	taskID, err := parseObjectID(c.Param("taskId"))
	if err != nil {
		BadRequest(c, "invalid task id")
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

	if err := h.tasks.AddFile(ctx, taskID, fid); err != nil {
		ServerError(c, "attach failed")
		return
	}

	task, _ := h.tasks.FindByID(ctx, taskID)
	OK(c, "file attached", task)
}

// DetachFile removes a file from a task.
func (h *TaskHandler) DetachFile(c *gin.Context) {
	taskID, err := parseObjectID(c.Param("taskId"))
	if err != nil {
		BadRequest(c, "invalid task id")
		return
	}
	fid, err := parseObjectID(c.Param("fileId"))
	if err != nil {
		BadRequest(c, "invalid fileId")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.tasks.RemoveFile(ctx, taskID, fid); err != nil {
		ServerError(c, "detach failed")
		return
	}
	OK(c, "file removed", nil)
}
