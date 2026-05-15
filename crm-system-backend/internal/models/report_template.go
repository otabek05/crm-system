package models

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

type ReportTemplate struct {
	ID        primitive.ObjectID `bson:"_id,omitempty" json:"id"`
	Name      string             `bson:"name" json:"name"`
	Icon      string             `bson:"icon" json:"icon"`
	Desc      string             `bson:"desc" json:"desc"`
	Content   string             `bson:"content" json:"content"`
	IsDefault bool               `bson:"isDefault" json:"isDefault"`
	CreatedBy primitive.ObjectID `bson:"createdBy" json:"createdBy"`
	CreatedAt time.Time          `bson:"createdAt" json:"createdAt"`
	UpdatedAt time.Time          `bson:"updatedAt" json:"updatedAt"`
}
