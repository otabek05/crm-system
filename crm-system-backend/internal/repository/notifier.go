package repository

import (
	"context"
	"time"

	"crm-system-backend/internal/hub"
	"crm-system-backend/internal/models"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

// shouldNotify checks user preferences for the given notification type.
func shouldNotify(prefs models.UserPreferences, t models.NotificationType) bool {
	np := prefs.Notifications
	if !np.Enabled {
		return false
	}
	switch t {
	case models.NotifNewIssue:
		return np.NewIssue
	case models.NotifIssueComment:
		return np.IssueComment
	case models.NotifNewTask:
		return np.NewTask
	case models.NotifTaskAssigned:
		return np.TaskAssigned
	case models.NotifNewCalendarEvent:
		return np.NewCalendarEvent
	case models.NotifNewDocument:
		return np.NewDocument
	case models.NotifNewMember:
		return np.NewMember
	default:
		return true
	}
}

func createNotif(ctx context.Context, repo *NotificationRepo, userID primitive.ObjectID, t models.NotificationType, title, message, actionURL string) {
	n := &models.Notification{
		UserID:    userID,
		Type:      t,
		Title:     title,
		Message:   message,
		ActionURL: actionURL,
	}
	if err := repo.Create(ctx, n); err == nil {
		// Push to user's live WebSocket channel immediately
		hub.Global.Broadcast(userID.Hex(), map[string]any{
			"type":    "notification",
			"payload": n,
		})
	}
}

// NotifyProjectMembers sends a typed notification to every project member except the actor,
// respecting each member's notification preferences.
func NotifyProjectMembers(
	projectID primitive.ObjectID,
	actorID primitive.ObjectID,
	t models.NotificationType,
	title, message, actionURL string,
) {
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
		defer cancel()

		project, err := (&ProjectRepo{}).FindByID(ctx, projectID)
		if err != nil {
			return
		}

		userRepo := &UserRepo{}
		notifRepo := &NotificationRepo{}

		for _, m := range project.Members {
			if m.UserID == actorID {
				continue
			}
			user, err := userRepo.FindByID(ctx, m.UserID)
			if err != nil {
				continue
			}
			if !shouldNotify(user.Preferences, t) {
				continue
			}
			createNotif(ctx, notifRepo, m.UserID, t, title, message, actionURL)
		}
	}()
}

// NotifyUsers sends a typed notification to a specific list of users,
// respecting each user's notification preferences.
func NotifyUsers(
	userIDs []primitive.ObjectID,
	t models.NotificationType,
	title, message, actionURL string,
) {
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
		defer cancel()

		userRepo := &UserRepo{}
		notifRepo := &NotificationRepo{}

		for _, uid := range userIDs {
			user, err := userRepo.FindByID(ctx, uid)
			if err != nil {
				continue
			}
			if !shouldNotify(user.Preferences, t) {
				continue
			}
			createNotif(ctx, notifRepo, uid, t, title, message, actionURL)
		}
	}()
}

// SendNotification is the legacy helper — kept for compatibility.
// New code should use NotifyProjectMembers or NotifyUsers.
func SendNotification(toUserID primitive.ObjectID, title, message, actionURL string) {
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		defer cancel()
		createNotif(ctx, &NotificationRepo{}, toUserID, models.NotifGeneral, title, message, actionURL)
	}()
}
