package models

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

type MemberRole string
type ProjectStatus string

const (
	MemberOwner  MemberRole = "owner"
	MemberEditor MemberRole = "editor"
	MemberViewer MemberRole = "viewer"

	ProjectActive   ProjectStatus = "active"
	ProjectArchived ProjectStatus = "archived"
	ProjectDeleted  ProjectStatus = "deleted"
)

type ProjectMember struct {
	UserID   primitive.ObjectID `bson:"userId" json:"userId"`
	Role     MemberRole         `bson:"role" json:"role"`
	JoinedAt time.Time          `bson:"joinedAt" json:"joinedAt"`
}

type Project struct {
	ID          primitive.ObjectID  `bson:"_id,omitempty" json:"id"`
	Name        string              `bson:"name" json:"name"`
	Description string              `bson:"description,omitempty" json:"description,omitempty"`
	OwnerID     primitive.ObjectID  `bson:"ownerId" json:"ownerId"`
	ParentID    *primitive.ObjectID `bson:"parentId,omitempty" json:"parentId,omitempty"`
	StorageSlug string              `bson:"storageSlug,omitempty" json:"storageSlug,omitempty"`
	Members     []ProjectMember     `bson:"members" json:"members"`
	Status      ProjectStatus       `bson:"status" json:"status"`
	IsPublic    bool                `bson:"isPublic" json:"isPublic"`
	Tags        []string            `bson:"tags" json:"tags"`
	Color       string              `bson:"color,omitempty" json:"color,omitempty"`
	Icon        string              `bson:"icon,omitempty" json:"icon,omitempty"`
	Overview    string              `bson:"overview,omitempty" json:"overview,omitempty"`
	CreatedAt   time.Time           `bson:"createdAt" json:"createdAt"`
	UpdatedAt   time.Time           `bson:"updatedAt" json:"updatedAt"`
	ArchivedAt  *time.Time          `bson:"archivedAt,omitempty" json:"archivedAt,omitempty"`
}
