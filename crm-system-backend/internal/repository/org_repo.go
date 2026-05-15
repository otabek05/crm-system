package repository

import (
	"context"
	"time"

	"crm-system-backend/internal/models"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
)

type OrgRepo struct{}

func (r *OrgRepo) col() *mongo.Collection { return Col("organization") }

func (r *OrgRepo) Get(ctx context.Context) (*models.Organization, error) {
	var org models.Organization
	err := r.col().FindOne(ctx, bson.M{}).Decode(&org)
	if err != nil {
		return nil, err
	}
	return &org, nil
}

func (r *OrgRepo) Create(ctx context.Context, org *models.Organization) error {
	org.ID = primitive.NewObjectID()
	org.CreatedAt = time.Now()
	org.UpdatedAt = time.Now()
	_, err := r.col().InsertOne(ctx, org)
	return err
}

func (r *OrgRepo) Update(ctx context.Context, update bson.M) error {
	update["updatedAt"] = time.Now()
	_, err := r.col().UpdateOne(ctx, bson.M{}, bson.M{"$set": update})
	return err
}

func SeedOrganization(name, description string) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	repo := &OrgRepo{}
	if _, err := repo.Get(ctx); err == nil {
		return // already exists
	}

	org := &models.Organization{
		Name:        name,
		Description: description,
		Color:       "#3b82f6",
	}
	if err := repo.Create(ctx, org); err != nil {
		return
	}
}
