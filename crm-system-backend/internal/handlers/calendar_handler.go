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

type CalendarHandler struct {
	events *repository.CalendarRepo
}

func NewCalendarHandler() *CalendarHandler {
	return &CalendarHandler{events: &repository.CalendarRepo{}}
}

func (h *CalendarHandler) List(c *gin.Context) {
	userID, err := parseObjectID(auth.GetUserID(c))
	if err != nil {
		BadRequest(c, "invalid user")
		return
	}

	from := time.Now().AddDate(0, -1, 0)
	to := time.Now().AddDate(0, 1, 0)

	if fromStr := c.Query("from"); fromStr != "" {
		if t, err := time.Parse(time.RFC3339, fromStr); err == nil {
			from = t
		}
	}
	if toStr := c.Query("to"); toStr != "" {
		if t, err := time.Parse(time.RFC3339, toStr); err == nil {
			to = t
		}
	}

	var projectFilter *primitive.ObjectID
	if pid := c.Query("projectId"); pid != "" {
		if id, err := parseObjectID(pid); err == nil {
			projectFilter = &id
		}
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	events, err := h.events.FindByDateRange(ctx, userID, from, to, projectFilter)
	if err != nil {
		ServerError(c, "failed to fetch events")
		return
	}

	if events == nil {
		events = []models.Event{}
	}
	OK(c, "events fetched successfully", events)
}

func (h *CalendarHandler) Create(c *gin.Context) {
	userID, err := parseObjectID(auth.GetUserID(c))
	if err != nil {
		BadRequest(c, "invalid user")
		return
	}

	var body struct {
		Title           string    `json:"title" binding:"required"`
		Description     string    `json:"description"`
		StartTime       time.Time `json:"startTime" binding:"required"`
		EndTime         time.Time `json:"endTime" binding:"required"`
		Timezone        string    `json:"timezone"`
		Location        string    `json:"location"`
		IsRecurring     bool      `json:"isRecurring"`
		RecurrenceRule  string    `json:"recurrenceRule"`
		ReminderMinutes []int     `json:"reminderMinutes"`
		Color           string    `json:"color"`
		IsPublic        bool      `json:"isPublic"`
		AttendeeIDs     []string  `json:"attendeeIds"`
		ProjectID       string    `json:"projectId"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	attendees := make([]models.Attendee, 0)
	for _, a := range body.AttendeeIDs {
		if id, err := parseObjectID(a); err == nil {
			attendees = append(attendees, models.Attendee{UserID: id, Status: models.AttendeePending})
		}
	}

	event := &models.Event{
		Title:           body.Title,
		Description:     body.Description,
		StartTime:       body.StartTime,
		EndTime:         body.EndTime,
		Timezone:        body.Timezone,
		Location:        body.Location,
		CreatedBy:       userID,
		Attendees:       attendees,
		IsRecurring:     body.IsRecurring,
		RecurrenceRule:  body.RecurrenceRule,
		ReminderMinutes: body.ReminderMinutes,
		Color:           body.Color,
		IsPublic:        body.IsPublic,
	}

	if body.ProjectID != "" {
		if pid, err := parseObjectID(body.ProjectID); err == nil {
			event.ProjectID = &pid
		}
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.events.Create(ctx, event); err != nil {
		ServerError(c, "failed to create event")
		return
	}

	calURL := "/calendar"
	if event.ProjectID != nil {
		calURL = "/workspace/" + event.ProjectID.Hex() + "/calendar"
		repository.NotifyProjectMembers(*event.ProjectID, userID, models.NotifNewCalendarEvent,
			"새 일정이 등록되었습니다",
			"[일정] "+event.Title,
			calURL,
		)
	}
	if len(attendees) > 0 {
		attendeeIDs := make([]primitive.ObjectID, 0, len(attendees))
		for _, a := range attendees {
			if a.UserID != userID {
				attendeeIDs = append(attendeeIDs, a.UserID)
			}
		}
		if len(attendeeIDs) > 0 {
			repository.NotifyUsers(attendeeIDs, models.NotifNewCalendarEvent,
				"일정에 초대되었습니다",
				"[일정] "+event.Title,
				calURL,
			)
		}
	}

	Created(c, "event created successfully", event)
}

func (h *CalendarHandler) Get(c *gin.Context) {
	id, err := parseObjectID(c.Param("eventId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	event, err := h.events.FindByID(ctx, id)
	if err != nil {
		NotFound(c, "event not found")
		return
	}

	OK(c, "event fetched successfully", event)
}

func (h *CalendarHandler) Update(c *gin.Context) {
	id, err := parseObjectID(c.Param("eventId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	var body struct {
		Title       string     `json:"title"`
		Description string     `json:"description"`
		StartTime   *time.Time `json:"startTime"`
		EndTime     *time.Time `json:"endTime"`
		Location    string     `json:"location"`
		Color       string     `json:"color"`
		IsPublic    *bool      `json:"isPublic"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	update := bson.M{}
	if body.Title != "" {
		update["title"] = body.Title
	}
	if body.Description != "" {
		update["description"] = body.Description
	}
	if body.StartTime != nil {
		update["startTime"] = body.StartTime
	}
	if body.EndTime != nil {
		update["endTime"] = body.EndTime
	}
	if body.Location != "" {
		update["location"] = body.Location
	}
	if body.Color != "" {
		update["color"] = body.Color
	}
	if body.IsPublic != nil {
		update["isPublic"] = *body.IsPublic
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.events.Update(ctx, id, update); err != nil {
		ServerError(c, "update failed")
		return
	}

	event, _ := h.events.FindByID(ctx, id)
	OK(c, "event updated successfully", event)
}

func (h *CalendarHandler) Delete(c *gin.Context) {
	id, err := parseObjectID(c.Param("eventId"))
	if err != nil {
		BadRequest(c, "invalid id")
		return
	}

	userID, _ := parseObjectID(auth.GetUserID(c))
	userRole, _ := c.Get(auth.UserRoleKey)

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	event, err := h.events.FindByID(ctx, id)
	if err != nil {
		NotFound(c, "event not found")
		return
	}

	if userRole != "admin" && event.CreatedBy != userID {
		Forbidden(c, "you can only delete your own events")
		return
	}

	if err := h.events.Delete(ctx, id); err != nil {
		ServerError(c, "delete failed")
		return
	}

	OK(c, "event deleted successfully", nil)
}

func (h *CalendarHandler) UpdateAttendance(c *gin.Context) {
	eventID, err := parseObjectID(c.Param("eventId"))
	if err != nil {
		BadRequest(c, "invalid event id")
		return
	}

	userID, _ := parseObjectID(auth.GetUserID(c))

	var body struct {
		Status models.AttendeeStatus `json:"status" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		BadRequest(c, err.Error())
		return
	}

	ctx, cancel := context.WithTimeout(c, 5*time.Second)
	defer cancel()

	if err := h.events.UpdateAttendeeStatus(ctx, eventID, userID, body.Status); err != nil {
		ServerError(c, "update failed")
		return
	}

	OK(c, "attendance updated successfully", nil)
}
