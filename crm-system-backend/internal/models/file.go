package models

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

type FileType string

const (
	FileImage    FileType = "image"
	FileVideo    FileType = "video"
	FilePDF      FileType = "pdf"
	FileExcel    FileType = "excel"
	FileDocument FileType = "document"
	FileOther    FileType = "other"
)

type FileMetadata struct {
	Width    int      `bson:"width,omitempty" json:"width,omitempty"`
	Height   int      `bson:"height,omitempty" json:"height,omitempty"`
	Duration float64  `bson:"duration,omitempty" json:"duration,omitempty"`
	Pages    int      `bson:"pages,omitempty" json:"pages,omitempty"`
	Sheets   []string `bson:"sheets,omitempty" json:"sheets,omitempty"`
}

type File struct {
	ID            primitive.ObjectID  `bson:"_id,omitempty" json:"id"`
	Filename      string              `bson:"filename" json:"filename"`
	OriginalName  string              `bson:"originalName" json:"originalName"`
	MimeType      string              `bson:"mimeType" json:"mimeType"`
	Size          int64               `bson:"size" json:"size"`
	FileType      FileType            `bson:"fileType" json:"fileType"`
	StoragePath   string              `bson:"storagePath" json:"-"`
	UploadedBy    primitive.ObjectID  `bson:"uploadedBy" json:"uploadedBy"`
	DocumentID    *primitive.ObjectID `bson:"documentId,omitempty" json:"documentId,omitempty"`
	ProjectID     *primitive.ObjectID `bson:"projectId,omitempty" json:"projectId,omitempty"`
	// Module identifies where the file belongs: "docs" | "maintenance"
	Module   string `bson:"module,omitempty" json:"module,omitempty"`
	// Category: "internal" (embedded in content) | "external" (sidebar attachment)
	Category string `bson:"category,omitempty" json:"category,omitempty"`
	Metadata      FileMetadata        `bson:"metadata" json:"metadata"`
	ThumbnailPath string              `bson:"thumbnailPath,omitempty" json:"-"`
	AccessCount   int                 `bson:"accessCount" json:"accessCount"`
	IsPublic      bool                `bson:"isPublic" json:"isPublic"`
	ExpiresAt     *time.Time          `bson:"expiresAt,omitempty" json:"expiresAt,omitempty"`
	CreatedAt     time.Time           `bson:"createdAt" json:"createdAt"`
	UpdatedAt     time.Time           `bson:"updatedAt" json:"updatedAt"`
}

type FileResponse struct {
	ID           primitive.ObjectID  `json:"id"`
	Filename     string              `json:"filename"`
	OriginalName string              `json:"originalName"`
	MimeType     string              `json:"mimeType"`
	Size         int64               `json:"size"`
	FileType     FileType            `json:"fileType"`
	URL          string              `json:"url"`
	DownloadURL  string              `json:"downloadUrl"`
	ThumbnailURL string              `json:"thumbnailUrl,omitempty"`
	Metadata     FileMetadata        `json:"metadata"`
	UploadedBy   primitive.ObjectID  `json:"uploadedBy"`
	DocumentID   *primitive.ObjectID `json:"documentId,omitempty"`
	ProjectID    *primitive.ObjectID `json:"projectId,omitempty"`
	CreatedAt    time.Time           `json:"createdAt"`
}
