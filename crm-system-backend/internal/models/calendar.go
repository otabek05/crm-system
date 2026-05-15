package models

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

type AttendeeStatus string

const (
	AttendeePending   AttendeeStatus = "pending"
	AttendeeAccepted  AttendeeStatus = "accepted"
	AttendeeDeclined  AttendeeStatus = "declined"
	AttendeeTentative AttendeeStatus = "tentative"
)

type Attendee struct {
	UserID primitive.ObjectID `bson:"userId" json:"userId"`
	Status AttendeeStatus     `bson:"status" json:"status"`
}

type Event struct {
	ID              primitive.ObjectID  `bson:"_id,omitempty" json:"id"`
	Title           string              `bson:"title" json:"title"`
	Description     string              `bson:"description,omitempty" json:"description,omitempty"`
	StartTime       time.Time           `bson:"startTime" json:"startTime"`
	EndTime         time.Time           `bson:"endTime" json:"endTime"`
	Timezone        string              `bson:"timezone,omitempty" json:"timezone,omitempty"`
	Location        string              `bson:"location,omitempty" json:"location,omitempty"`
	CreatedBy       primitive.ObjectID  `bson:"createdBy" json:"createdBy"`
	Attendees       []Attendee          `bson:"attendees" json:"attendees"`
	ProjectID       *primitive.ObjectID `bson:"projectId,omitempty" json:"projectId,omitempty"`
	RelatedTaskID   *primitive.ObjectID `bson:"relatedTaskId,omitempty" json:"relatedTaskId,omitempty"`
	RelatedDocID    *primitive.ObjectID `bson:"relatedDocId,omitempty" json:"relatedDocId,omitempty"`
	IsRecurring     bool                `bson:"isRecurring" json:"isRecurring"`
	RecurrenceRule  string              `bson:"recurrenceRule,omitempty" json:"recurrenceRule,omitempty"`
	ReminderMinutes []int               `bson:"reminderMinutes" json:"reminderMinutes"`
	Color           string              `bson:"color,omitempty" json:"color,omitempty"`
	IsPublic        bool                `bson:"isPublic" json:"isPublic"`
	CreatedAt       time.Time           `bson:"createdAt" json:"createdAt"`
	UpdatedAt       time.Time           `bson:"updatedAt" json:"updatedAt"`
}
