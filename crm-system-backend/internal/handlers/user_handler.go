package handlers

import (
	"context"
	"strings"
	"time"

	"crm-system-backend/internal/auth"
	"crm-system-backend/internal/models"
	"crm-system-backend/internal/repository"

	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type UserHandler struct {
	users *repository.UserRepo
}

func NewUserHandler() *UserHandler {
	return &UserHandler{users: &repository.UserRepo{}}
}

func (h *UserHandler) Me(c *gin.Context) {
	userID, err := parseObjectID(auth.GetUserID(c))
	if err != nil {
		BadRequest(c, "invalid user id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	user, err := h.users.FindByID(ctx, userID)
	if err != nil {
		NotFound(c, "user not found")
		return
	}

	OK(c, "user fetched successfully", user.ToPublic())
}

func (h *UserHandler) UpdateMe(c *gin.Context) {
	userID, err := parseObjectID(auth.GetUserID(c))
	if err != nil {
		BadRequest(c, "invalid user id")
		return
	}

	var body struct {
		Name      string `json:"name"`
		AvatarURL string `json:"avatarUrl"`
		Bio       string `json:"bio"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	update := bson.M{}
	if body.Name != "" {
		update["name"] = body.Name
	}
	if body.AvatarURL != "" {
		update["avatarUrl"] = body.AvatarURL
	}
	if body.Bio != "" {
		update["bio"] = body.Bio
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.users.Update(ctx, userID, update); err != nil {
		ServerError(c, "update failed")
		return
	}

	user, _ := h.users.FindByID(ctx, userID)
	OK(c, "profile updated successfully", user.ToPublic())
}

func (h *UserHandler) GetByID(c *gin.Context) {
	id, err := parseObjectID(c.Param("id"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	user, err := h.users.FindByID(ctx, id)
	if err != nil {
		NotFound(c, "user not found")
		return
	}

	OK(c, "user fetched successfully", user.ToPublic())
}

func (h *UserHandler) Search(c *gin.Context) {
	q := c.Query("q")
	if q == "" {
		BadRequest(c, "query parameter 'q' is required")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	users, err := h.users.Search(ctx, q)
	if err != nil {
		ServerError(c, "search failed")
		return
	}

	result := make([]interface{}, len(users))
	for i, u := range users {
		result[i] = u.ToPublic()
	}
	OK(c, "search results", result)
}

func (h *UserHandler) UpdatePreferences(c *gin.Context) {
	userID, err := parseObjectID(auth.GetUserID(c))
	if err != nil {
		BadRequest(c, "invalid user id")
		return
	}

	var prefs struct {
		Theme       string             `json:"theme"`
		Notifications *models.NotifPrefs `json:"notifications"`
		EmailDigest string             `json:"emailDigest"`
		Timezone    string             `json:"timezone"`
	}
	if err := c.ShouldBindJSON(&prefs); err != nil {
		BadRequest(c, err.Error())
		return
	}

	update := bson.M{}
	if prefs.Theme != "" {
		update["preferences.theme"] = prefs.Theme
	}
	if prefs.Notifications != nil {
		update["preferences.notifications"] = prefs.Notifications
	}
	if prefs.EmailDigest != "" {
		update["preferences.emailDigest"] = prefs.EmailDigest
	}
	if prefs.Timezone != "" {
		update["preferences.timezone"] = prefs.Timezone
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if len(update) > 0 {
		if err := h.users.Update(ctx, userID, update); err != nil {
			ServerError(c, "update failed")
			return
		}
	}

	user, _ := h.users.FindByID(ctx, userID)
	OK(c, "preferences updated successfully", gin.H{"preferences": user.Preferences})
}

func (h *UserHandler) BatchGet(c *gin.Context) {
	rawIDs := c.Query("ids")
	if rawIDs == "" {
		OK(c, "ok", []interface{}{})
		return
	}
	var oids []primitive.ObjectID
	for _, s := range strings.Split(rawIDs, ",") {
		if id, err := parseObjectID(strings.TrimSpace(s)); err == nil {
			oids = append(oids, id)
		}
	}
	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()
	users, _ := h.users.FindByIDs(ctx, oids)
	result := make([]interface{}, len(users))
	for i, u := range users {
		result[i] = u.ToPublic()
	}
	OK(c, "ok", result)
}

func (h *UserHandler) Delete(c *gin.Context) {
	userID, err := parseObjectID(auth.GetUserID(c))
	if err != nil {
		BadRequest(c, "invalid user id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.users.Update(ctx, userID, bson.M{"status": "inactive"}); err != nil {
		ServerError(c, "delete failed")
		return
	}

	OK(c, "account deactivated successfully", nil)
}
