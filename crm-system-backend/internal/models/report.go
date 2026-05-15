package models

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

type ReportPeriod string

const (
	ReportWeekly  ReportPeriod = "weekly"
	ReportMonthly ReportPeriod = "monthly"
	ReportCustom  ReportPeriod = "custom"
)

type Report struct {
	ID        primitive.ObjectID `bson:"_id,omitempty" json:"id"`
	Title     string             `bson:"title" json:"title"`
	Content   string             `bson:"content" json:"content"`
	ProjectID *primitive.ObjectID `bson:"projectId,omitempty" json:"projectId,omitempty"`
	AuthorID  primitive.ObjectID `bson:"authorId" json:"authorId"`
	Period    ReportPeriod       `bson:"period" json:"period"`
	WeekStart *time.Time         `bson:"weekStart,omitempty" json:"weekStart,omitempty"`
	WeekEnd   *time.Time         `bson:"weekEnd,omitempty" json:"weekEnd,omitempty"`
	Tags      []string           `bson:"tags" json:"tags"`
	CreatedAt time.Time          `bson:"createdAt" json:"createdAt"`
	UpdatedAt time.Time          `bson:"updatedAt" json:"updatedAt"`
}
