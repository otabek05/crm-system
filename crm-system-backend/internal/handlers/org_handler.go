package handlers

import (
	"context"
	"time"

	"crm-system-backend/internal/auth"
	"crm-system-backend/internal/repository"

	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson"
)

type OrgHandler struct {
	repo *repository.OrgRepo
}

func NewOrgHandler() *OrgHandler { return &OrgHandler{repo: &repository.OrgRepo{}} }

func (h *OrgHandler) Get(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()
	org, err := h.repo.Get(ctx)
	if err != nil {
		NotFound(c, "organization not found")
		return
	}
	OK(c, "ok", org)
}

func (h *OrgHandler) Update(c *gin.Context) {
	var body struct {
		Name        string `json:"name"`
		Description string `json:"description"`
		Color       string `json:"color"`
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
	if body.Color != "" {
		update["color"] = body.Color
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.repo.Update(ctx, update); err != nil {
		ServerError(c, "update failed")
		return
	}

	org, _ := h.repo.Get(ctx)
	OK(c, "organization updated", org)
}

var _ = auth.UserRoleKey
