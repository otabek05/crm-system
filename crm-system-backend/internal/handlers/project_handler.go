package handlers

import (
	"context"
	"log"
	"time"

	"crm-system-backend/internal/auth"
	"crm-system-backend/internal/fileserver"
	"crm-system-backend/internal/models"
	"crm-system-backend/internal/repository"

	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson"
)

type ProjectHandler struct {
	projects *repository.ProjectRepo
}

func NewProjectHandler() *ProjectHandler {
	return &ProjectHandler{projects: &repository.ProjectRepo{}}
}

func (h *ProjectHandler) List(c *gin.Context) {
	userID, err := parseObjectID(auth.GetUserID(c))
	if err != nil {
		BadRequest(c, "invalid user")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	// If rootOnly=true return only top-level projects
	if c.Query("rootOnly") == "true" {
		projects, err := h.projects.FindRoots(ctx, userID)
		if err != nil {
			ServerError(c, "failed to fetch projects")
			return
		}
		if projects == nil {
			projects = []models.Project{}
		}
		OK(c, "projects fetched successfully", projects)
		return
	}

	projects, err := h.projects.FindByUserID(ctx, userID)
	if err != nil {
		ServerError(c, "failed to fetch projects")
		return
	}

	if projects == nil {
		projects = []models.Project{}
	}
	OK(c, "projects fetched successfully", projects)
}

func (h *ProjectHandler) GetChildren(c *gin.Context) {
	id, err := parseObjectID(c.Param("projectId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	children, err := h.projects.FindChildren(ctx, id)
	if err != nil {
		ServerError(c, "failed to fetch sub-projects")
		return
	}

	if children == nil {
		children = []models.Project{}
	}
	OK(c, "sub-projects fetched successfully", children)
}

func (h *ProjectHandler) Create(c *gin.Context) {
	userID, err := parseObjectID(auth.GetUserID(c))
	if err != nil {
		BadRequest(c, "invalid user")
		return
	}
	if role, _ := c.Get(auth.UserRoleKey); role != "admin" {
		Forbidden(c, "프로젝트 생성은 관리자만 가능합니다")
		return
	}

	var body struct {
		Name        string   `json:"name" binding:"required,min=2"`
		Description string   `json:"description"`
		IsPublic    bool     `json:"isPublic"`
		Tags        []string `json:"tags"`
		ParentID    string   `json:"parentId"`
		Color       string   `json:"color"`
		Icon        string   `json:"icon"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	slug := fileserver.Slugify(body.Name)

	project := &models.Project{
		Name:        body.Name,
		Description: body.Description,
		OwnerID:     userID,
		IsPublic:    body.IsPublic,
		Tags:        body.Tags,
		Color:       body.Color,
		Icon:        body.Icon,
		StorageSlug: slug,
		Status:      models.ProjectActive,
		Members: []models.ProjectMember{
			{UserID: userID, Role: models.MemberOwner, JoinedAt: time.Now()},
		},
	}

	if body.ParentID != "" {
		if pid, err := parseObjectID(body.ParentID); err == nil {
			project.ParentID = &pid
		}
	}
	if project.Tags == nil {
		project.Tags = []string{}
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.projects.Create(ctx, project); err != nil {
		ServerError(c, "failed to create project")
		return
	}

	// Create organised storage directories using the human-readable slug
	if err := fileserver.CreateProjectDirs(slug); err != nil {
		log.Printf("warn: could not create project dirs for %s: %v", slug, err)
		// Non-fatal — uploads will still fall back to MkdirAll in Save()
	}

	Created(c, "project created successfully", project)
}

func (h *ProjectHandler) Get(c *gin.Context) {
	id, err := parseObjectID(c.Param("projectId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	project, err := h.projects.FindByID(ctx, id)
	if err != nil {
		NotFound(c, "project not found")
		return
	}

	OK(c, "project fetched successfully", project)
}

func (h *ProjectHandler) Update(c *gin.Context) {
	id, err := parseObjectID(c.Param("projectId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}
	if role, _ := c.Get(auth.UserRoleKey); role != "admin" {
		Forbidden(c, "프로젝트 수정은 관리자만 가능합니다")
		return
	}

	var body struct {
		Name        string   `json:"name"`
		Description string   `json:"description"`
		Overview    *string  `json:"overview"`
		IsPublic    *bool    `json:"isPublic"`
		Tags        []string `json:"tags"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	update := bson.M{}
	if body.Name != "" {
		update["name"] = body.Name
	}
	if body.Description != "" {
		update["description"] = body.Description
	}
	if body.Overview != nil {
		update["overview"] = *body.Overview
	}
	if body.IsPublic != nil {
		update["isPublic"] = *body.IsPublic
	}
	if body.Tags != nil {
		update["tags"] = body.Tags
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.projects.Update(ctx, id, update); err != nil {
		ServerError(c, "update failed")
		return
	}

	project, _ := h.projects.FindByID(ctx, id)
	OK(c, "project updated successfully", project)
}

func (h *ProjectHandler) Delete(c *gin.Context) {
	id, err := parseObjectID(c.Param("projectId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.projects.Update(ctx, id, bson.M{"status": models.ProjectDeleted}); err != nil {
		ServerError(c, "delete failed")
		return
	}

	OK(c, "project deleted successfully", nil)
}

func (h *ProjectHandler) AddMember(c *gin.Context) {
	id, err := parseObjectID(c.Param("projectId"))
	if err != nil {
		BadRequest(c, "invalid project id")
		return
	}

	var body struct {
		UserID string            `json:"userId" binding:"required"`
		Role   models.MemberRole `json:"role" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	uid, err := parseObjectID(body.UserID)
	if err != nil {
		BadRequest(c, "invalid userId")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	member := models.ProjectMember{UserID: uid, Role: body.Role}
	if err := h.projects.AddMember(ctx, id, member); err != nil {
		ServerError(c, "failed to add member")
		return
	}

	OK(c, "member added successfully", nil)
}

func (h *ProjectHandler) RemoveMember(c *gin.Context) {
	id, err := parseObjectID(c.Param("projectId"))
	if err != nil {
		BadRequest(c, "invalid project id")
		return
	}

	uid, err := parseObjectID(c.Param("userId"))
	if err != nil {
		BadRequest(c, "invalid user id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.projects.RemoveMember(ctx, id, uid); err != nil {
		ServerError(c, "failed to remove member")
		return
	}

	OK(c, "member removed successfully", nil)
}

func (h *ProjectHandler) UpdateMemberRole(c *gin.Context) {
	id, err := parseObjectID(c.Param("projectId"))
	if err != nil {
		BadRequest(c, "invalid project id")
		return
	}

	uid, err := parseObjectID(c.Param("userId"))
	if err != nil {
		BadRequest(c, "invalid user id")
		return
	}

	var body struct {
		Role models.MemberRole `json:"role" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.projects.UpdateMemberRole(ctx, id, uid, body.Role); err != nil {
		ServerError(c, "update failed")
		return
	}

	OK(c, "member role updated successfully", nil)
}
