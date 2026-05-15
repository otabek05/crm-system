package models

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

type MaintenanceStatus string

const (
	MaintenanceOpen       MaintenanceStatus = "open"
	MaintenanceInProgress MaintenanceStatus = "in-progress"
	MaintenanceDone       MaintenanceStatus = "done"
	MaintenanceCancelled  MaintenanceStatus = "cancelled"
)

type MaintenanceComment struct {
	ID        primitive.ObjectID `bson:"_id,omitempty" json:"id"`
	UserID    primitive.ObjectID `bson:"userId" json:"userId"`
	Text      string             `bson:"text" json:"text"`
	CreatedAt time.Time          `bson:"createdAt" json:"createdAt"`
}

type Maintenance struct {
	ID             primitive.ObjectID   `bson:"_id,omitempty" json:"id"`
	Title          string               `bson:"title" json:"title"`
	Content        string               `bson:"content" json:"content"`
	ProjectID      primitive.ObjectID   `bson:"projectId" json:"projectId"`
	CreatedBy      primitive.ObjectID   `bson:"createdBy" json:"createdBy"`
	AssignedTo     *primitive.ObjectID  `bson:"assignedTo,omitempty" json:"assignedTo,omitempty"`
	Reviewers      []primitive.ObjectID `bson:"reviewers" json:"reviewers"`
	Status         MaintenanceStatus    `bson:"status" json:"status"`
	Tags           []string             `bson:"tags" json:"tags"`
	AttachedFiles  []primitive.ObjectID `bson:"attachedFiles" json:"attachedFiles"`
	Comments       []MaintenanceComment `bson:"comments" json:"comments"`
	CreatedAt      time.Time            `bson:"createdAt" json:"createdAt"`
	UpdatedAt      time.Time            `bson:"updatedAt" json:"updatedAt"`
}
