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

type ReportRepo struct{}

func (r *ReportRepo) col() *mongo.Collection { return Col("reports") }

func (r *ReportRepo) Create(ctx context.Context, report *models.Report) error {
	report.ID = primitive.NewObjectID()
	report.CreatedAt = time.Now()
	report.UpdatedAt = time.Now()
	if report.Tags == nil {
		report.Tags = []string{}
	}
	_, err := r.col().InsertOne(ctx, report)
	return err
}

func (r *ReportRepo) FindByID(ctx context.Context, id primitive.ObjectID) (*models.Report, error) {
	var report models.Report
	err := r.col().FindOne(ctx, bson.M{"_id": id}).Decode(&report)
	return &report, err
}

func (r *ReportRepo) FindByProject(ctx context.Context, projectID primitive.ObjectID, period string) ([]models.Report, error) {
	filter := bson.M{"projectId": projectID}
	if period != "" {
		filter["period"] = period
	}
	opts := options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}})
	cursor, err := r.col().Find(ctx, filter, opts)
	if err != nil {
		return nil, err
	}
	var reports []models.Report
	return reports, cursor.All(ctx, &reports)
}

func (r *ReportRepo) FindAll(ctx context.Context, period string) ([]models.Report, error) {
	filter := bson.M{}
	if period != "" {
		filter["period"] = period
	}
	opts := options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}})
	cursor, err := r.col().Find(ctx, filter, opts)
	if err != nil {
		return nil, err
	}
	var reports []models.Report
	return reports, cursor.All(ctx, &reports)
}

func (r *ReportRepo) FindByAuthor(ctx context.Context, authorID primitive.ObjectID, period string) ([]models.Report, error) {
	filter := bson.M{"authorId": authorID}
	if period != "" {
		filter["period"] = period
	}
	opts := options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}})
	cursor, err := r.col().Find(ctx, filter, opts)
	if err != nil {
		return nil, err
	}
	var reports []models.Report
	return reports, cursor.All(ctx, &reports)
}

func (r *ReportRepo) Update(ctx context.Context, id primitive.ObjectID, update bson.M) error {
	update["updatedAt"] = time.Now()
	_, err := r.col().UpdateOne(ctx, bson.M{"_id": id}, bson.M{"$set": update})
	return err
}

func (r *ReportRepo) Delete(ctx context.Context, id primitive.ObjectID) error {
	_, err := r.col().DeleteOne(ctx, bson.M{"_id": id})
	return err
}
