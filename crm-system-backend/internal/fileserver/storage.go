package fileserver

import (
	"fmt"
	"io"
	"mime/multipart"
	"os"
	"path/filepath"
	"strings"
	"unicode"

	"crm-system-backend/config"
	"crm-system-backend/internal/models"

	"github.com/google/uuid"
)

// Slugify converts a project name into a safe, human-readable directory name.
// Korean/CJK characters are kept as-is; filesystem-unsafe chars are stripped.
func Slugify(name string) string {
	var b strings.Builder
	for _, r := range strings.TrimSpace(name) {
		switch {
		case r == '/' || r == '\\' || r == ':' || r == '*' || r == '?' ||
			r == '"' || r == '<' || r == '>' || r == '|' || r == '.':
			// skip unsafe chars
		case unicode.IsSpace(r):
			b.WriteRune('_')
		default:
			b.WriteRune(r)
		}
	}
	if s := b.String(); s != "" {
		return s
	}
	return "project"
}

// CreateProjectDirs creates the full directory tree for a new project.
// projectSlug is the human-readable folder name (from Slugify); falls back to the hex ID.
//
//	storage/projects/{slug}/docs/internal
//	storage/projects/{slug}/docs/external
//	storage/projects/{slug}/maintenance/internal
//	storage/projects/{slug}/maintenance/external
func CreateProjectDirs(projectSlug string) error {
	base := filepath.Join(config.App.StoragePath, "projects", projectSlug)
	dirs := []string{
		filepath.Join(base, "docs", "internal"),
		filepath.Join(base, "docs", "external"),
		filepath.Join(base, "maintenance", "internal"),
		filepath.Join(base, "maintenance", "external"),
	}
	for _, d := range dirs {
		if err := os.MkdirAll(d, 0755); err != nil {
			return fmt.Errorf("create dir %s: %w", d, err)
		}
	}
	return nil
}

func extFromMime(mimeType string) string {
	m := map[string]string{
		"image/jpeg":       ".jpg",
		"image/png":        ".png",
		"image/gif":        ".gif",
		"image/webp":       ".webp",
		"video/mp4":        ".mp4",
		"video/webm":       ".webm",
		"video/quicktime":  ".mov",
		"video/x-msvideo":  ".avi",
		"application/pdf":  ".pdf",
		"application/vnd.ms-excel":                                                      ".xls",
		"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":             ".xlsx",
		"application/msword":                                                             ".doc",
		"application/vnd.openxmlformats-officedocument.wordprocessingml.document":       ".docx",
		"application/vnd.openxmlformats-officedocument.presentationml.presentation":     ".pptx",
		"application/vnd.ms-powerpoint":                                                 ".ppt",
		"application/zip":        ".zip",
		"application/x-zip-compressed": ".zip",
		"application/x-hwp":     ".hwp",
		"text/plain":             ".txt",
		"text/csv":               ".csv",
		"text/markdown":          ".md",
	}
	if ext, ok := m[mimeType]; ok {
		return ext
	}
	return ""
}

// Save writes the uploaded file to organised storage and returns its path.
//   - projectSlug (human-readable folder name), module ("docs"|"maintenance"), category ("internal"|"external")
//     determine the sub-directory; falls back to a flat uploads/ tree when not provided.
func Save(
	header *multipart.FileHeader,
	ft models.FileType,
	mimeType string,
	projectSlug, module, category string,
) (storagePath, filename string, err error) {
	src, err := header.Open()
	if err != nil {
		return "", "", err
	}
	defer src.Close()

	ext := extFromMime(mimeType)
	if ext == "" {
		ext = filepath.Ext(header.Filename)
	}

	id := uuid.New().String()
	filename = id + ext

	var dir string
	if projectSlug != "" && module != "" && category != "" {
		dir = filepath.Join(config.App.StoragePath, "projects", projectSlug, module, category)
	} else if projectSlug != "" {
		// Project known but module/category not specified → misc bucket
		dir = filepath.Join(config.App.StoragePath, "projects", projectSlug, "misc")
	} else {
		// Global fallback (no project context)
		dir = filepath.Join(config.App.StoragePath, "uploads", string(ft)+"s")
	}

	if err = os.MkdirAll(dir, 0755); err != nil {
		return "", "", fmt.Errorf("create storage dir: %w", err)
	}

	storagePath = filepath.Join(dir, filename)
	dst, err := os.Create(storagePath)
	if err != nil {
		return "", "", fmt.Errorf("create file: %w", err)
	}
	defer dst.Close()

	if _, err = io.Copy(dst, src); err != nil {
		return "", "", fmt.Errorf("write file: %w", err)
	}

	return storagePath, filename, nil
}

// Delete removes a file from local storage.
func Delete(storagePath string) error {
	return os.Remove(storagePath)
}
