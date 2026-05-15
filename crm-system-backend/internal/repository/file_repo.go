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

type FileRepo struct{}

func (r *FileRepo) col() *mongo.Collection { return Col("files") }

func (r *FileRepo) Create(ctx context.Context, f *models.File) error {
	f.ID = primitive.NewObjectID()
	f.CreatedAt = time.Now()
	f.UpdatedAt = time.Now()
	_, err := r.col().InsertOne(ctx, f)
	return err
}

func (r *FileRepo) FindByID(ctx context.Context, id primitive.ObjectID) (*models.File, error) {
	var f models.File
	err := r.col().FindOne(ctx, bson.M{"_id": id}).Decode(&f)
	return &f, err
}

func (r *FileRepo) FindByDocument(ctx context.Context, docID primitive.ObjectID) ([]models.File, error) {
	opts := options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}})
	cursor, err := r.col().Find(ctx, bson.M{"documentId": docID}, opts)
	if err != nil {
		return nil, err
	}
	var files []models.File
	return files, cursor.All(ctx, &files)
}

func (r *FileRepo) FindByProject(ctx context.Context, projectID primitive.ObjectID) ([]models.File, error) {
	opts := options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}})
	cursor, err := r.col().Find(ctx, bson.M{"projectId": projectID}, opts)
	if err != nil {
		return nil, err
	}
	var files []models.File
	return files, cursor.All(ctx, &files)
}

func (r *FileRepo) Delete(ctx context.Context, id primitive.ObjectID) error {
	_, err := r.col().DeleteOne(ctx, bson.M{"_id": id})
	return err
}

func (r *FileRepo) IncrementAccess(ctx context.Context, id primitive.ObjectID) {
	r.col().UpdateOne(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"accessCount": 1}})
}

func (r *FileRepo) SetDocument(ctx context.Context, fileID, docID primitive.ObjectID) error {
	_, err := r.col().UpdateOne(ctx,
		bson.M{"_id": fileID},
		bson.M{"$set": bson.M{"documentId": docID, "updatedAt": time.Now()}},
	)
	return err
}
