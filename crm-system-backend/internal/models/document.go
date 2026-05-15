package models

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

type DocStatus string
type DocVisibility string
type CollabPermission string

const (
	DocDraft     DocStatus = "draft"
	DocPublished DocStatus = "published"
	DocArchived  DocStatus = "archived"

	VisPrivate DocVisibility = "private"
	VisTeam    DocVisibility = "team"
	VisPublic  DocVisibility = "public"

	PermView  CollabPermission = "view"
	PermEdit  CollabPermission = "edit"
	PermAdmin CollabPermission = "admin"
)

type Collaborator struct {
	UserID     primitive.ObjectID `bson:"userId" json:"userId"`
	Permission CollabPermission   `bson:"permission" json:"permission"`
}

type Document struct {
	ID            primitive.ObjectID   `bson:"_id,omitempty" json:"id"`
	Title         string               `bson:"title" json:"title"`
	Slug          string               `bson:"slug,omitempty" json:"slug,omitempty"`
	Content       string               `bson:"content" json:"content"`
	ProjectID     primitive.ObjectID   `bson:"projectId" json:"projectId"`
	AuthorID      primitive.ObjectID   `bson:"authorId" json:"authorId"`
	ParentDocID   *primitive.ObjectID  `bson:"parentDocId,omitempty" json:"parentDocId,omitempty"`
	Description   string               `bson:"description,omitempty" json:"description,omitempty"`
	Status        DocStatus            `bson:"status" json:"status"`
	Visibility    DocVisibility        `bson:"visibility" json:"visibility"`
	Tags          []string             `bson:"tags" json:"tags"`
	AttachedFiles []primitive.ObjectID `bson:"attachedFiles" json:"attachedFiles"`
	Version       int                  `bson:"version" json:"version"`
	ViewCount     int                  `bson:"viewCount" json:"viewCount"`
	Collaborators []Collaborator       `bson:"collaborators" json:"collaborators"`
	CreatedAt     time.Time            `bson:"createdAt" json:"createdAt"`
	UpdatedAt     time.Time            `bson:"updatedAt" json:"updatedAt"`
	PublishedAt   *time.Time           `bson:"publishedAt,omitempty" json:"publishedAt,omitempty"`
	LastEditedBy  *primitive.ObjectID  `bson:"lastEditedBy,omitempty" json:"lastEditedBy,omitempty"`
}

type DocumentHistory struct {
	ID                primitive.ObjectID `bson:"_id,omitempty" json:"id"`
	DocumentID        primitive.ObjectID `bson:"documentId" json:"documentId"`
	Content           string             `bson:"content" json:"content"`
	EditedBy          primitive.ObjectID `bson:"editedBy" json:"editedBy"`
	ChangeDescription string             `bson:"changeDescription,omitempty" json:"changeDescription,omitempty"`
	Version           int                `bson:"version" json:"version"`
	CreatedAt         time.Time          `bson:"createdAt" json:"createdAt"`
}
