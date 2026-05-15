package models

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

type IssueStatus string

const (
	IssueOpen       IssueStatus = "open"
	IssueInProgress IssueStatus = "in-progress"
	IssueResolved   IssueStatus = "resolved"
	IssueClosed     IssueStatus = "closed"
)

type IssueReviewStatus string

const (
	IssueReviewNone             IssueReviewStatus = ""
	IssueReviewPending          IssueReviewStatus = "pending"
	IssueReviewApproved         IssueReviewStatus = "approved"
	IssueReviewChangesRequested IssueReviewStatus = "changes-requested"
)

type IssueComment struct {
	ID        primitive.ObjectID `bson:"_id,omitempty" json:"id"`
	UserID    primitive.ObjectID `bson:"userId" json:"userId"`
	Text      string             `bson:"text" json:"text"`
	CreatedAt time.Time          `bson:"createdAt" json:"createdAt"`
}

type Issue struct {
	ID           primitive.ObjectID  `bson:"_id,omitempty" json:"id"`
	Title        string              `bson:"title" json:"title"`
	Description  string              `bson:"description,omitempty" json:"description,omitempty"`
	ProjectID    primitive.ObjectID  `bson:"projectId" json:"projectId"`
	CreatedBy    primitive.ObjectID  `bson:"createdBy" json:"createdBy"`
	AssignedTo   *primitive.ObjectID `bson:"assignedTo,omitempty" json:"assignedTo,omitempty"`
	ReviewedBy   *primitive.ObjectID `bson:"reviewedBy,omitempty" json:"reviewedBy,omitempty"`
	ReviewStatus IssueReviewStatus   `bson:"reviewStatus,omitempty" json:"reviewStatus,omitempty"`
	ReviewNote   string              `bson:"reviewNote,omitempty" json:"reviewNote,omitempty"`
	Status       IssueStatus         `bson:"status" json:"status"`
	Priority     TaskPriority        `bson:"priority" json:"priority"`
	Tags         []string            `bson:"tags" json:"tags"`
	Comments     []IssueComment      `bson:"comments" json:"comments"`
	CreatedAt    time.Time           `bson:"createdAt" json:"createdAt"`
	UpdatedAt    time.Time           `bson:"updatedAt" json:"updatedAt"`
}
