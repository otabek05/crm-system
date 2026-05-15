package handlers

import (
	"context"
	"net/http"
	"time"

	"crm-system-backend/internal/auth"
	"crm-system-backend/internal/models"
	"crm-system-backend/internal/repository"

	"github.com/gin-gonic/gin"
)

type AuthHandler struct {
	users *repository.UserRepo
}

func NewAuthHandler() *AuthHandler {
	return &AuthHandler{users: &repository.UserRepo{}}
}

type registerRequest struct {
	Name     string `json:"name" binding:"required,min=2"`
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required,min=4"`
}

type loginRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required"`
}

func (h *AuthHandler) Register(c *gin.Context) {
	var req registerRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		BadRequest(c, err.Error())
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if existing, _ := h.users.FindByEmail(ctx, req.Email); existing != nil {
		Conflict(c, "email already registered")
		return
	}

	hashed, err := auth.HashPassword(req.Password)
	if err != nil {
		ServerErrorWithLog(c, "failed to process password", err)
		return
	}

	user := &models.User{
		Name:     req.Name,
		Email:    req.Email,
		Password: hashed,
		Role:     models.RoleUser,
		Status:   models.StatusActive,
		Preferences: models.UserPreferences{
			Theme:                "light",
			Notifications: models.DefaultNotifPrefs(),
			EmailDigest:          "weekly",
			Timezone:             "UTC",
		},
	}

	if err := h.users.Create(ctx, user); err != nil {
		ServerErrorWithLog(c, "failed to create user", err)
		return
	}

	tokens, err := auth.GenerateTokenPair(user.ID, user.Email, string(user.Role))
	if err != nil {
		ServerError(c, "failed to generate tokens")
		return
	}

	Created(c, "account created successfully", gin.H{
		"user":   user.ToPublic(),
		"tokens": tokens,
	})
}

func (h *AuthHandler) Login(c *gin.Context) {
	var req loginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		BadRequest(c, err.Error())
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	user, err := h.users.FindByEmail(ctx, req.Email)
	if err != nil || !auth.CheckPassword(req.Password, user.Password) {
		Unauthorized(c, "invalid email or password")
		return
	}

	if user.Status != models.StatusActive {
		Forbidden(c, "account is not active")
		return
	}

	tokens, err := auth.GenerateTokenPair(user.ID, user.Email, string(user.Role))
	if err != nil {
		ServerErrorWithLog(c, "failed to generate tokens", err)
		return
	}

	now := time.Now()
	h.users.Update(ctx, user.ID, map[string]interface{}{"lastLoginAt": now})

	OK(c, "login successful", gin.H{
		"user":   user.ToPublic(),
		"tokens": tokens,
	})
}

func (h *AuthHandler) Refresh(c *gin.Context) {
	type refreshReq struct {
		RefreshToken string `json:"refreshToken" binding:"required"`
	}
	var req refreshReq
	if err := c.ShouldBindJSON(&req); err != nil {
		BadRequest(c, err.Error())
		return
	}

	claims, err := auth.ValidateToken(req.RefreshToken)
	if err != nil {
		Unauthorized(c, "invalid refresh token")
		return
	}

	userID, err := parseObjectID(claims.UserID)
	if err != nil {
		Unauthorized(c, "invalid token")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	user, err := h.users.FindByID(ctx, userID)
	if err != nil || user.Status != models.StatusActive {
		Unauthorized(c, "user not found or inactive")
		return
	}

	tokens, err := auth.GenerateTokenPair(user.ID, user.Email, string(user.Role))
	if err != nil {
		ServerError(c, "failed to generate tokens")
		return
	}

	OK(c, "token refreshed", gin.H{"tokens": tokens})
}

// BootstrapAdmin promotes the calling user to admin — only works when no admin exists yet.
func (h *AuthHandler) BootstrapAdmin(c *gin.Context) {
	type req struct {
		UserID string `json:"userId" binding:"required"`
	}
	var body req
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	// Check no admins exist
	existingAdmins, _ := h.users.Search(ctx, "")
	for _, u := range existingAdmins {
		if u.Role == models.RoleAdmin {
			Forbidden(c, "an admin already exists — use the admin panel to manage roles")
			return
		}
	}

	userID, err := parseObjectID(body.UserID)
	if err != nil {
		BadRequest(c, "invalid userId")
		return
	}

	if err := h.users.Update(ctx, userID, map[string]interface{}{"role": models.RoleAdmin}); err != nil {
		ServerError(c, "failed to promote user")
		return
	}

	user, _ := h.users.FindByID(ctx, userID)
	OK(c, "user promoted to admin", user.ToPublic())
}

// keep net/http imported
var _ = http.StatusOK
