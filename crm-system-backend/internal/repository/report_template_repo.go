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

type ReportTemplateRepo struct{}

func (r *ReportTemplateRepo) col() *mongo.Collection { return Col("report_templates") }

func (r *ReportTemplateRepo) Create(ctx context.Context, t *models.ReportTemplate) error {
	t.ID = primitive.NewObjectID()
	t.CreatedAt = time.Now()
	t.UpdatedAt = time.Now()
	_, err := r.col().InsertOne(ctx, t)
	return err
}

func (r *ReportTemplateRepo) FindAll(ctx context.Context) ([]models.ReportTemplate, error) {
	opts := options.Find().SetSort(bson.D{{Key: "isDefault", Value: -1}, {Key: "createdAt", Value: 1}})
	cursor, err := r.col().Find(ctx, bson.M{}, opts)
	if err != nil {
		return nil, err
	}
	var out []models.ReportTemplate
	return out, cursor.All(ctx, &out)
}

func (r *ReportTemplateRepo) FindByID(ctx context.Context, id primitive.ObjectID) (*models.ReportTemplate, error) {
	var t models.ReportTemplate
	err := r.col().FindOne(ctx, bson.M{"_id": id}).Decode(&t)
	return &t, err
}

func (r *ReportTemplateRepo) Update(ctx context.Context, id primitive.ObjectID, update bson.M) error {
	update["updatedAt"] = time.Now()
	_, err := r.col().UpdateOne(ctx, bson.M{"_id": id}, bson.M{"$set": update})
	return err
}

func (r *ReportTemplateRepo) Delete(ctx context.Context, id primitive.ObjectID) error {
	_, err := r.col().DeleteOne(ctx, bson.M{"_id": id})
	return err
}
