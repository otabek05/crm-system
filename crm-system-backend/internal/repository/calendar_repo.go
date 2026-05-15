package repository

import (
	"context"
	"time"

	"crm-system-backend/internal/models"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type CalendarRepo struct{}

func (r *CalendarRepo) col() *mongo.Collection { return Col("events") }

func (r *CalendarRepo) Create(ctx context.Context, event *models.Event) error {
	event.ID = primitive.NewObjectID()
	event.CreatedAt = time.Now()
	event.UpdatedAt = time.Now()
	if event.Attendees == nil {
		event.Attendees = []models.Attendee{}
	}
	if event.ReminderMinutes == nil {
		event.ReminderMinutes = []int{}
	}
	_, err := r.col().InsertOne(ctx, event)
	return err
}

func (r *CalendarRepo) FindByID(ctx context.Context, id primitive.ObjectID) (*models.Event, error) {
	var event models.Event
	err := r.col().FindOne(ctx, bson.M{"_id": id}).Decode(&event)
	return &event, err
}

func (r *CalendarRepo) FindByDateRange(ctx context.Context, userID primitive.ObjectID, from, to time.Time, projectID *primitive.ObjectID) ([]models.Event, error) {
	filter := bson.M{
		"startTime": bson.M{"$lte": to},
		"endTime":   bson.M{"$gte": from},
	}

	if projectID != nil {
		filter["projectId"] = projectID
	} else {
		filter["$or"] = []bson.M{
			{"createdBy": userID},
			{"attendees.userId": userID},
			{"isPublic": true},
		}
	}
	opts := options.Find().SetSort(bson.D{{Key: "startTime", Value: 1}})
	cursor, err := r.col().Find(ctx, filter, opts)
	if err != nil {
		return nil, err
	}
	var events []models.Event
	return events, cursor.All(ctx, &events)
}

func (r *CalendarRepo) Update(ctx context.Context, id primitive.ObjectID, update bson.M) error {
	update["updatedAt"] = time.Now()
	_, err := r.col().UpdateOne(ctx, bson.M{"_id": id}, bson.M{"$set": update})
	return err
}

func (r *CalendarRepo) Delete(ctx context.Context, id primitive.ObjectID) error {
	_, err := r.col().DeleteOne(ctx, bson.M{"_id": id})
	return err
}

func (r *CalendarRepo) UpdateAttendeeStatus(ctx context.Context, eventID, userID primitive.ObjectID, status models.AttendeeStatus) error {
	_, err := r.col().UpdateOne(ctx,
		bson.M{"_id": eventID, "attendees.userId": userID},
		bson.M{"$set": bson.M{"attendees.$.status": status, "updatedAt": time.Now()}},
	)
	return err
}
