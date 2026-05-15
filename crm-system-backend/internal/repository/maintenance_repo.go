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

type MaintenanceRepo struct{}

func (r *MaintenanceRepo) col() *mongo.Collection { return Col("maintenance") }

func (r *MaintenanceRepo) Create(ctx context.Context, m *models.Maintenance) error {
	m.ID = primitive.NewObjectID()
	m.CreatedAt = time.Now()
	m.UpdatedAt = time.Now()
	if m.Tags == nil {
		m.Tags = []string{}
	}
	if m.Comments == nil {
		m.Comments = []models.MaintenanceComment{}
	}
	if m.Reviewers == nil {
		m.Reviewers = []primitive.ObjectID{}
	}
	if m.AttachedFiles == nil {
		m.AttachedFiles = []primitive.ObjectID{}
	}
	_, err := r.col().InsertOne(ctx, m)
	return err
}

func (r *MaintenanceRepo) FindByID(ctx context.Context, id primitive.ObjectID) (*models.Maintenance, error) {
	var m models.Maintenance
	err := r.col().FindOne(ctx, bson.M{"_id": id}).Decode(&m)
	if err != nil {
		return nil, err
	}
	return &m, nil
}

func (r *MaintenanceRepo) FindByProject(ctx context.Context, projectID primitive.ObjectID, status string) ([]models.Maintenance, error) {
	filter := bson.M{"projectId": projectID}
	if status != "" {
		filter["status"] = status
	}
	opts := options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}})
	cursor, err := r.col().Find(ctx, filter, opts)
	if err != nil {
		return nil, err
	}
	var items []models.Maintenance
	return items, cursor.All(ctx, &items)
}

func (r *MaintenanceRepo) Update(ctx context.Context, id primitive.ObjectID, update bson.M) error {
	update["updatedAt"] = time.Now()
	_, err := r.col().UpdateOne(ctx, bson.M{"_id": id}, bson.M{"$set": update})
	return err
}

func (r *MaintenanceRepo) Delete(ctx context.Context, id primitive.ObjectID) error {
	_, err := r.col().DeleteOne(ctx, bson.M{"_id": id})
	return err
}

func (r *MaintenanceRepo) AddComment(ctx context.Context, maintenanceID primitive.ObjectID, comment models.MaintenanceComment) error {
	comment.ID = primitive.NewObjectID()
	comment.CreatedAt = time.Now()
	_, err := r.col().UpdateOne(ctx,
		bson.M{"_id": maintenanceID},
		bson.M{
			"$push": bson.M{"comments": comment},
			"$set":  bson.M{"updatedAt": time.Now()},
		},
	)
	return err
}
