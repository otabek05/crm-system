package fileserver

import (
	"errors"
	"mime/multipart"
	"net/http"
	"path/filepath"
	"strings"

	"crm-system-backend/config"
	"crm-system-backend/internal/models"
)

var allowedMimeTypes = map[string]models.FileType{
	"image/jpeg":  models.FileImage,
	"image/png":   models.FileImage,
	"image/gif":   models.FileImage,
	"image/webp":  models.FileImage,
	"video/mp4":                       models.FileVideo,
	"video/webm":                      models.FileVideo,
	"video/quicktime":                 models.FileVideo,
	"video/x-msvideo":                 models.FileVideo,
	"application/pdf":                 models.FilePDF,
	"application/vnd.ms-excel":        models.FileExcel,
	"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": models.FileExcel,
	"application/msword":              models.FileDocument,
	"application/vnd.openxmlformats-officedocument.wordprocessingml.document": models.FileDocument,
	"application/vnd.openxmlformats-officedocument.presentationml.presentation": models.FileDocument,
	"application/vnd.ms-powerpoint":   models.FileDocument,
	"application/zip":                 models.FileOther,
	"application/x-zip-compressed":    models.FileOther,
	"application/x-hwp":               models.FileOther,
	"application/haansofthwp":         models.FileOther,
	"text/plain":                      models.FileDocument,
	"text/csv":                        models.FileDocument,
	"text/markdown":                   models.FileDocument,
}

func Validate(header *multipart.FileHeader) (models.FileType, string, error) {
	maxBytes := config.App.MaxFileSizeMB * 1024 * 1024
	if header.Size > maxBytes {
		return "", "", errors.New("file exceeds maximum size limit")
	}

	f, err := header.Open()
	if err != nil {
		return "", "", err
	}
	defer f.Close()

	buf := make([]byte, 512)
	n, err := f.Read(buf)
	if err != nil {
		return "", "", err
	}

	detected := http.DetectContentType(buf[:n])
	detected = strings.TrimSpace(strings.Split(detected, ";")[0])

	fileType, ok := allowedMimeTypes[detected]
	if !ok {
		// Extension fallback for types the sniffer misidentifies
		ext := strings.ToLower(filepath.Ext(header.Filename))
		switch ext {
		case ".xlsx":
			fileType, detected = models.FileExcel, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
		case ".xls":
			fileType, detected = models.FileExcel, "application/vnd.ms-excel"
		case ".pdf":
			fileType, detected = models.FilePDF, "application/pdf"
		case ".docx":
			fileType, detected = models.FileDocument, "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
		case ".doc":
			fileType, detected = models.FileDocument, "application/msword"
		case ".pptx":
			fileType, detected = models.FileDocument, "application/vnd.openxmlformats-officedocument.presentationml.presentation"
		case ".ppt":
			fileType, detected = models.FileDocument, "application/vnd.ms-powerpoint"
		case ".zip":
			fileType, detected = models.FileOther, "application/zip"
		case ".hwp":
			fileType, detected = models.FileOther, "application/x-hwp"
		case ".csv":
			fileType, detected = models.FileDocument, "text/csv"
		case ".txt":
			fileType, detected = models.FileDocument, "text/plain"
		case ".md", ".markdown":
			fileType, detected = models.FileDocument, "text/markdown"
		default:
			return "", "", errors.New("file type not allowed: " + ext)
		}
	}

	return fileType, detected, nil
}
