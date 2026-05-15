package handlers

import (
	"context"
	"time"

	"crm-system-backend/internal/auth"
	"crm-system-backend/internal/models"
	"crm-system-backend/internal/repository"

	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type AdminHandler struct {
	users *repository.UserRepo
}

func NewAdminHandler() *AdminHandler {
	return &AdminHandler{users: &repository.UserRepo{}}
}

func (h *AdminHandler) ListUsers(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	users, err := h.users.FindAll(ctx)
	if err != nil {
		ServerError(c, "failed to fetch users")
		return
	}

	result := make([]models.UserPublic, len(users))
	for i, u := range users {
		result[i] = u.ToPublic()
	}
	OK(c, "users fetched successfully", result)
}

func (h *AdminHandler) UpdateUserRole(c *gin.Context) {
	id, err := parseObjectID(c.Param("id"))
	if err != nil {
		BadRequest(c, "invalid user id")
		return
	}

	var body struct {
		Role models.UserRole `json:"role" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	if body.Role != models.RoleAdmin && body.Role != models.RoleUser && body.Role != models.RoleEmployee {
		BadRequest(c, "invalid role — use admin, user, or employee")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.users.Update(ctx, id, bson.M{"role": body.Role}); err != nil {
		ServerError(c, "update failed")
		return
	}

	user, _ := h.users.FindByID(ctx, id)
	OK(c, "user role updated", user.ToPublic())
}

func (h *AdminHandler) CreateUser(c *gin.Context) {
	var body struct {
		Name       string          `json:"name" binding:"required"`
		Email      string          `json:"email" binding:"required,email"`
		Password   string          `json:"password" binding:"required,min=4"`
		Role       models.UserRole `json:"role"`
		Occupation string          `json:"occupation"`
		Department string          `json:"department"`
		Phone      string          `json:"phone"`
		Bio        string          `json:"bio"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if existing, _ := h.users.FindByEmail(ctx, body.Email); existing != nil {
		Conflict(c, "이미 등록된 이메일입니다")
		return
	}

	hashed, err := auth.HashPassword(body.Password)
	if err != nil {
		ServerError(c, "failed to process password")
		return
	}

	role := body.Role
	if role == "" {
		role = models.RoleUser
	}

	user := &models.User{
		Name:       body.Name,
		Email:      body.Email,
		Password:   hashed,
		Role:       role,
		Occupation: body.Occupation,
		Department: body.Department,
		Phone:      body.Phone,
		Bio:        body.Bio,
		Status:     models.StatusActive,
		Preferences: models.UserPreferences{
			Theme:                "light",
			Notifications: models.DefaultNotifPrefs(),
			EmailDigest:          "weekly",
			Timezone:             "Asia/Seoul",
		},
	}

	if err := h.users.Create(ctx, user); err != nil {
		ServerError(c, "failed to create user")
		return
	}

	Created(c, "user created successfully", user.ToPublic())
}

func (h *AdminHandler) UpdateUser(c *gin.Context) {
	id, err := parseObjectID(c.Param("id"))
	if err != nil {
		BadRequest(c, "invalid user id")
		return
	}

	var body struct {
		Name       string `json:"name"`
		Occupation string `json:"occupation"`
		Department string `json:"department"`
		Phone      string `json:"phone"`
		Bio        string `json:"bio"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	update := bson.M{"updatedAt": time.Now()}
	if body.Name != "" {
		update["name"] = body.Name
	}
	update["occupation"] = body.Occupation
	update["department"] = body.Department
	update["phone"] = body.Phone
	update["bio"] = body.Bio

	if err := h.users.Update(ctx, id, update); err != nil {
		ServerError(c, "update failed")
		return
	}

	user, _ := h.users.FindByID(ctx, id)
	OK(c, "user updated", user.ToPublic())
}

func (h *AdminHandler) DeleteUser(c *gin.Context) {
	id, err := parseObjectID(c.Param("id"))
	if err != nil {
		BadRequest(c, "invalid user id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.users.Update(ctx, id, bson.M{"status": models.StatusSuspended}); err != nil {
		ServerError(c, "delete failed")
		return
	}

	_ = primitive.NilObjectID
	OK(c, "user suspended", nil)
}
