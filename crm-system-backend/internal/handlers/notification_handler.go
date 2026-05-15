package handlers

import (
	"context"
	"net/http"
	"time"

	"crm-system-backend/internal/auth"
	"crm-system-backend/internal/hub"
	"crm-system-backend/internal/models"
	"crm-system-backend/internal/repository"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

var notifUpgrader = websocket.Upgrader{CheckOrigin: func(r *http.Request) bool { return true }}

type NotificationHandler struct {
	repo *repository.NotificationRepo
}

func NewNotificationHandler() *NotificationHandler {
	return &NotificationHandler{repo: &repository.NotificationRepo{}}
}

func (h *NotificationHandler) List(c *gin.Context) {
	userID, err := parseObjectID(auth.GetUserID(c))
	if err != nil {
		BadRequest(c, "invalid user")
		return
	}
	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	items, err := h.repo.FindByUser(ctx, userID)
	if err != nil {
		ServerError(c, "failed to fetch notifications")
		return
	}
	if items == nil {
		items = []models.Notification{}
	}
	count, _ := h.repo.UnreadCount(ctx, userID)
	OK(c, "ok", gin.H{"items": items, "unread": count})
}

func (h *NotificationHandler) MarkRead(c *gin.Context) {
	userID, _ := parseObjectID(auth.GetUserID(c))
	id, err := parseObjectID(c.Param("id"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}
	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()
	h.repo.MarkRead(ctx, id, userID)
	OK(c, "ok", nil)
}

func (h *NotificationHandler) MarkAllRead(c *gin.Context) {
	userID, _ := parseObjectID(auth.GetUserID(c))
	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()
	h.repo.MarkAllRead(ctx, userID)
	OK(c, "ok", nil)
}

// WS upgrades to WebSocket and streams live notifications to the authenticated user.
// Auth via ?token=<JWT> query param (standard HTTP headers can't be set during WS upgrade).
func (h *NotificationHandler) WS(c *gin.Context) {
	// token already validated by auth.Middleware (which reads ?token= via extractToken)
	userID, err := parseObjectID(auth.GetUserID(c))
	if err != nil {
		c.AbortWithStatus(http.StatusUnauthorized)
		return
	}
	conn, err := notifUpgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		return
	}
	hub.ServeClient(userID.Hex(), conn)
}
