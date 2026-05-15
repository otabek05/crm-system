package handlers

import (
	"context"
	"fmt"
	"os"
	"time"

	"crm-system-backend/config"
	"crm-system-backend/internal/auth"
	"crm-system-backend/internal/fileserver"
	"crm-system-backend/internal/models"
	"crm-system-backend/internal/repository"

	"github.com/gin-gonic/gin"
)

type FileHandler struct {
	files    *repository.FileRepo
	docs     *repository.DocumentRepo
	projects *repository.ProjectRepo
}

func NewFileHandler() *FileHandler {
	return &FileHandler{
		files:    &repository.FileRepo{},
		docs:     &repository.DocumentRepo{},
		projects: &repository.ProjectRepo{},
	}
}

func (h *FileHandler) Upload(c *gin.Context) {
	userID, err := parseObjectID(auth.GetUserID(c))
	if err != nil {
		BadRequest(c, "invalid user")
		return
	}

	header, err := c.FormFile("file")
	if err != nil {
		BadRequest(c, "file field is required")
		return
	}

	fileType, mimeType, err := fileserver.Validate(header)
	if err != nil {
		BadRequest(c, err.Error())
		return
	}

	// Read routing context from form
	module := c.PostForm("module")     // "docs" | "maintenance"
	category := c.PostForm("category") // "internal" | "external"
	projIDStr := c.PostForm("projectId")

	// Sanitise to allowed values
	if module != "docs" && module != "maintenance" {
		module = "docs"
	}
	if category != "internal" && category != "external" {
		category = "internal"
	}

	// Resolve project slug for human-readable storage path
	projectSlug := ""
	if projIDStr != "" {
		if pid, err := parseObjectID(projIDStr); err == nil {
			pctx, pcancel := context.WithTimeout(c, 3*time.Second)
			proj, perr := h.projects.FindByID(pctx, pid)
			pcancel()
			if perr == nil && proj != nil {
				if proj.StorageSlug != "" {
					projectSlug = proj.StorageSlug
				} else {
					// Fallback for projects created before this change
					projectSlug = projIDStr
				}
			}
		}
	}

	storagePath, filename, err := fileserver.Save(header, fileType, mimeType, projectSlug, module, category)
	if err != nil {
		ServerError(c, "failed to save file")
		return
	}

	f := &models.File{
		Filename:     filename,
		OriginalName: header.Filename,
		MimeType:     mimeType,
		Size:         header.Size,
		FileType:     fileType,
		StoragePath:  storagePath,
		UploadedBy:   userID,
		Module:       module,
		Category:     category,
	}

	if docID := c.PostForm("documentId"); docID != "" {
		if id, err := parseObjectID(docID); err == nil {
			f.DocumentID = &id
		}
	}
	if projIDStr != "" {
		if id, err := parseObjectID(projIDStr); err == nil {
			f.ProjectID = &id
		}
	}

	ctx, cancel := context.WithTimeout(c, 10*time.Second)
	defer cancel()

	if err := h.files.Create(ctx, f); err != nil {
		os.Remove(storagePath)
		ServerError(c, "failed to save file metadata")
		return
	}

	if f.DocumentID != nil {
		h.docs.AttachFile(ctx, *f.DocumentID, f.ID)
	}

	Created(c, "file uploaded successfully", h.toResponse(f, c))
}

func (h *FileHandler) GetMetadata(c *gin.Context) {
	id, err := parseObjectID(c.Param("fileId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	f, err := h.files.FindByID(ctx, id)
	if err != nil {
		NotFound(c, "file not found")
		return
	}

	OK(c, "file fetched successfully", h.toResponse(f, c))
}

func (h *FileHandler) Download(c *gin.Context) {
	id, err := parseObjectID(c.Param("fileId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	f, err := h.files.FindByID(ctx, id)
	if err != nil {
		NotFound(c, "file not found")
		return
	}

	go h.files.IncrementAccess(context.Background(), id)

	disposition := "attachment"
	if c.Query("inline") == "true" {
		disposition = "inline"
	}

	c.Header("Content-Disposition", fmt.Sprintf(`%s; filename="%s"`, disposition, f.OriginalName))
	c.Header("Content-Type", f.MimeType)
	c.File(f.StoragePath)
}

func (h *FileHandler) Delete(c *gin.Context) {
	id, err := parseObjectID(c.Param("fileId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	f, err := h.files.FindByID(ctx, id)
	if err != nil {
		NotFound(c, "file not found")
		return
	}

	if err := h.files.Delete(ctx, id); err != nil {
		ServerError(c, "delete failed")
		return
	}

	fileserver.Delete(f.StoragePath)

	OK(c, "file deleted successfully", nil)
}

func (h *FileHandler) ListByDocument(c *gin.Context) {
	docID, err := parseObjectID(c.Param("docId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	files, err := h.files.FindByDocument(ctx, docID)
	if err != nil {
		ServerError(c, "failed to fetch files")
		return
	}

	result := make([]models.FileResponse, len(files))
	for i := range files {
		result[i] = h.toResponse(&files[i], c)
	}
	OK(c, "files fetched successfully", result)
}

// PublicInline serves a file without requiring auth — safe for <img>/<video> src attributes.
func (h *FileHandler) PublicInline(c *gin.Context) {
	id, err := parseObjectID(c.Param("fileId"))
	if err != nil {
		c.Status(400)
		return
	}
	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()
	f, err := h.files.FindByID(ctx, id)
	if err != nil {
		c.Status(404)
		return
	}
	c.Header("Content-Disposition", fmt.Sprintf(`inline; filename="%s"`, f.OriginalName))
	c.Header("Content-Type", f.MimeType)
	c.Header("Cache-Control", "public, max-age=86400")
	c.File(f.StoragePath)
}

func (h *FileHandler) toResponse(f *models.File, c *gin.Context) models.FileResponse {
	var base string
	if host := c.Request.Host; host != "" {
		scheme := "http"
		if c.Request.TLS != nil {
			scheme = "https"
		}
		base = fmt.Sprintf("%s://%s", scheme, host)
	} else if config.App != nil && config.App.AppURL != "" {
		base = config.App.AppURL
	} else {
		base = "http://localhost:8080"
	}
	return models.FileResponse{
		ID:           f.ID,
		Filename:     f.Filename,
		OriginalName: f.OriginalName,
		MimeType:     f.MimeType,
		Size:         f.Size,
		FileType:     f.FileType,
		URL:          fmt.Sprintf("%s/media/%s", base, f.ID.Hex()),
		DownloadURL:  fmt.Sprintf("%s/api/v1/files/%s/download", base, f.ID.Hex()),
		Metadata:     f.Metadata,
		UploadedBy:   f.UploadedBy,
		DocumentID:   f.DocumentID,
		ProjectID:    f.ProjectID,
		CreatedAt:    f.CreatedAt,
	}
}
