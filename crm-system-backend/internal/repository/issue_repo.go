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

type IssueRepo struct{}

func (r *IssueRepo) col() *mongo.Collection { return Col("issues") }

func (r *IssueRepo) Create(ctx context.Context, issue *models.Issue) error {
	issue.ID = primitive.NewObjectID()
	issue.CreatedAt = time.Now()
	issue.UpdatedAt = time.Now()
	if issue.Tags == nil {
		issue.Tags = []string{}
	}
	if issue.Comments == nil {
		issue.Comments = []models.IssueComment{}
	}
	_, err := r.col().InsertOne(ctx, issue)
	return err
}

func (r *IssueRepo) FindByID(ctx context.Context, id primitive.ObjectID) (*models.Issue, error) {
	var issue models.Issue
	err := r.col().FindOne(ctx, bson.M{"_id": id}).Decode(&issue)
	if err != nil {
		return nil, err
	}
	return &issue, nil
}

func (r *IssueRepo) FindByProject(ctx context.Context, projectID primitive.ObjectID, status, priority string) ([]models.Issue, error) {
	filter := bson.M{"projectId": projectID}
	if status != "" {
		filter["status"] = status
	}
	if priority != "" {
		filter["priority"] = priority
	}
	opts := options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}})
	cursor, err := r.col().Find(ctx, filter, opts)
	if err != nil {
		return nil, err
	}
	var issues []models.Issue
	return issues, cursor.All(ctx, &issues)
}

func (r *IssueRepo) Update(ctx context.Context, id primitive.ObjectID, update bson.M) error {
	update["updatedAt"] = time.Now()
	_, err := r.col().UpdateOne(ctx, bson.M{"_id": id}, bson.M{"$set": update})
	return err
}

func (r *IssueRepo) Delete(ctx context.Context, id primitive.ObjectID) error {
	_, err := r.col().DeleteOne(ctx, bson.M{"_id": id})
	return err
}

func (r *IssueRepo) AddComment(ctx context.Context, issueID primitive.ObjectID, comment models.IssueComment) error {
	comment.ID = primitive.NewObjectID()
	comment.CreatedAt = time.Now()
	_, err := r.col().UpdateOne(ctx,
		bson.M{"_id": issueID},
		bson.M{
			"$push": bson.M{"comments": comment},
			"$set":  bson.M{"updatedAt": time.Now()},
		},
	)
	return err
}
