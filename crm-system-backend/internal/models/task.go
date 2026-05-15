package models

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

type TaskStatus string
type TaskPriority string

const (
	TaskTodo       TaskStatus = "todo"
	TaskInProgress TaskStatus = "in-progress"
	TaskReview     TaskStatus = "review"
	TaskDone       TaskStatus = "done"
	TaskCancelled  TaskStatus = "cancelled"

	PriorityLow      TaskPriority = "low"
	PriorityMedium   TaskPriority = "medium"
	PriorityHigh     TaskPriority = "high"
	PriorityCritical TaskPriority = "critical"

	ReviewPending          = "pending"
	ReviewApproved         = "approved"
	ReviewChangesRequested = "changes_requested"
)

type TaskComment struct {
	ID        primitive.ObjectID `bson:"_id,omitempty" json:"id"`
	UserID    primitive.ObjectID `bson:"userId" json:"userId"`
	Text      string             `bson:"text" json:"text"`
	CreatedAt time.Time          `bson:"createdAt" json:"createdAt"`
}

type ActivityEventType string

const (
	ActivityStatusChanged   ActivityEventType = "status_changed"
	ActivityReviewRequested ActivityEventType = "review_requested"
	ActivityReviewSubmitted ActivityEventType = "review_submitted"
)

type ActivityEvent struct {
	ID         primitive.ObjectID `bson:"_id,omitempty" json:"id"`
	Type       ActivityEventType  `bson:"type" json:"type"`
	UserID     primitive.ObjectID `bson:"userId" json:"userId"`
	CreatedAt  time.Time          `bson:"createdAt" json:"createdAt"`
	FromStatus string             `bson:"fromStatus,omitempty" json:"fromStatus,omitempty"`
	ToStatus   string             `bson:"toStatus,omitempty" json:"toStatus,omitempty"`
	Decision   string             `bson:"decision,omitempty" json:"decision,omitempty"`
	Comment    string             `bson:"comment,omitempty" json:"comment,omitempty"`
}

type ChecklistItem struct {
	ID        primitive.ObjectID `bson:"_id,omitempty" json:"id"`
	Text      string             `bson:"text" json:"text"`
	Done      bool               `bson:"done" json:"done"`
	CreatedAt time.Time          `bson:"createdAt" json:"createdAt"`
}

type ReviewRequest struct {
	ID          primitive.ObjectID  `bson:"_id,omitempty" json:"id"`
	RequestedBy primitive.ObjectID  `bson:"requestedBy" json:"requestedBy"`
	RequestedAt time.Time           `bson:"requestedAt" json:"requestedAt"`
	ReviewedBy  *primitive.ObjectID `bson:"reviewedBy,omitempty" json:"reviewedBy,omitempty"`
	ReviewedAt  *time.Time          `bson:"reviewedAt,omitempty" json:"reviewedAt,omitempty"`
	Status      string              `bson:"status" json:"status"` // pending / approved / changes_requested
	Comment     string              `bson:"comment,omitempty" json:"comment,omitempty"`
}

type Task struct {
	ID                primitive.ObjectID   `bson:"_id,omitempty" json:"id"`
	Number            int                  `bson:"number,omitempty" json:"number,omitempty"`
	Title             string               `bson:"title" json:"title"`
	Description       string               `bson:"description,omitempty" json:"description,omitempty"`
	ProjectID         primitive.ObjectID   `bson:"projectId" json:"projectId"`
	CreatedBy         primitive.ObjectID   `bson:"createdBy" json:"createdBy"`
	AssignedTo        []primitive.ObjectID `bson:"assignedTo" json:"assignedTo"`
	Status            TaskStatus           `bson:"status" json:"status"`
	Priority          TaskPriority         `bson:"priority" json:"priority"`
	DueDate           *time.Time           `bson:"dueDate,omitempty" json:"dueDate,omitempty"`
	StartDate         *time.Time           `bson:"startDate,omitempty" json:"startDate,omitempty"`
	ParentTaskID      *primitive.ObjectID  `bson:"parentTaskId,omitempty" json:"parentTaskId,omitempty"`
	Subtasks          []primitive.ObjectID `bson:"subtasks" json:"subtasks"`
	EstimatedHours    float64              `bson:"estimatedHours,omitempty" json:"estimatedHours,omitempty"`
	ActualHours       float64              `bson:"actualHours,omitempty" json:"actualHours,omitempty"`
	Tags              []string             `bson:"tags" json:"tags"`
	AttachedDocuments []primitive.ObjectID `bson:"attachedDocuments" json:"attachedDocuments"`
	AttachedFiles     []primitive.ObjectID `bson:"attachedFiles" json:"attachedFiles"`
	Checklist         []ChecklistItem      `bson:"checklist" json:"checklist"`
	ReviewRequests    []ReviewRequest      `bson:"reviewRequests" json:"reviewRequests"`
	Comments          []TaskComment        `bson:"comments" json:"comments"`
	Activities        []ActivityEvent      `bson:"activities" json:"activities"`
	CreatedAt         time.Time            `bson:"createdAt" json:"createdAt"`
	UpdatedAt         time.Time            `bson:"updatedAt" json:"updatedAt"`
}
