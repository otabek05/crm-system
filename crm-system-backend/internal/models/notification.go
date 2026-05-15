package models

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

type NotificationType string
type NotificationEntityType string

const (
	NotifNewIssue         NotificationType = "new_issue"
	NotifIssueComment     NotificationType = "issue_comment"
	NotifIssueStatus      NotificationType = "issue_status_changed"
	NotifNewTask          NotificationType = "new_task"
	NotifTaskAssigned     NotificationType = "task_assigned"
	NotifTaskStatus       NotificationType = "task_status_changed"
	NotifNewCalendarEvent NotificationType = "new_calendar_event"
	NotifNewDocument      NotificationType = "new_document"
	NotifNewMember        NotificationType = "new_member"
	NotifGeneral          NotificationType = "general"

	EntityDocument    NotificationEntityType = "document"
	EntityTask        NotificationEntityType = "task"
	EntityEvent       NotificationEntityType = "event"
	EntityProject     NotificationEntityType = "project"
	EntityMaintenance NotificationEntityType = "maintenance"
)

type Notification struct {
	ID                primitive.ObjectID     `bson:"_id,omitempty" json:"id"`
	UserID            primitive.ObjectID     `bson:"userId" json:"userId"`
	Type              NotificationType       `bson:"type" json:"type"`
	RelatedEntityID   *primitive.ObjectID    `bson:"relatedEntityId,omitempty" json:"relatedEntityId,omitempty"`
	RelatedEntityType NotificationEntityType `bson:"relatedEntityType,omitempty" json:"relatedEntityType,omitempty"`
	Title             string                 `bson:"title" json:"title"`
	Message           string                 `bson:"message" json:"message"`
	IsRead            bool                   `bson:"isRead" json:"isRead"`
	ActionURL         string                 `bson:"actionUrl,omitempty" json:"actionUrl,omitempty"`
	CreatedAt         time.Time              `bson:"createdAt" json:"createdAt"`
	ReadAt            *time.Time             `bson:"readAt,omitempty" json:"readAt,omitempty"`
}
