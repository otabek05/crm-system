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

type DocumentRepo struct{}

func (r *DocumentRepo) col() *mongo.Collection        { return Col("documents") }
func (r *DocumentRepo) historyCol() *mongo.Collection { return Col("document_history") }

func (r *DocumentRepo) Create(ctx context.Context, doc *models.Document) error {
	doc.ID = primitive.NewObjectID()
	doc.CreatedAt = time.Now()
	doc.UpdatedAt = time.Now()
	doc.Version = 1
	if doc.Tags == nil {
		doc.Tags = []string{}
	}
	if doc.AttachedFiles == nil {
		doc.AttachedFiles = []primitive.ObjectID{}
	}
	if doc.Collaborators == nil {
		doc.Collaborators = []models.Collaborator{}
	}
	_, err := r.col().InsertOne(ctx, doc)
	return err
}

func (r *DocumentRepo) FindByID(ctx context.Context, id primitive.ObjectID) (*models.Document, error) {
	var doc models.Document
	err := r.col().FindOne(ctx, bson.M{"_id": id, "status": bson.M{"$ne": models.DocArchived}}).Decode(&doc)
	if err != nil {
		return nil, err
	}
	return &doc, nil
}

func (r *DocumentRepo) FindByProject(ctx context.Context, projectID primitive.ObjectID, status string) ([]models.Document, error) {
	// Always exclude archived documents from the list
	filter := bson.M{
		"projectId": projectID,
		"status":    bson.M{"$ne": models.DocArchived},
	}
	if status != "" {
		filter["status"] = status
	}
	// Include content so the frontend can display it without a separate fetch
	opts := options.Find().SetSort(bson.D{{Key: "updatedAt", Value: -1}})
	cursor, err := r.col().Find(ctx, filter, opts)
	if err != nil {
		return nil, err
	}
	var docs []models.Document
	return docs, cursor.All(ctx, &docs)
}

func (r *DocumentRepo) Update(ctx context.Context, id primitive.ObjectID, update bson.M) error {
	update["updatedAt"] = time.Now()
	_, err := r.col().UpdateOne(ctx, bson.M{"_id": id}, bson.M{"$set": update})
	return err
}

func (r *DocumentRepo) IncrementVersion(ctx context.Context, id primitive.ObjectID) (int, error) {
	var doc models.Document
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.col().FindOneAndUpdate(ctx,
		bson.M{"_id": id},
		bson.M{"$inc": bson.M{"version": 1}, "$set": bson.M{"updatedAt": time.Now()}},
		opts,
	).Decode(&doc)
	if err != nil {
		return 0, err
	}
	return doc.Version, nil
}

func (r *DocumentRepo) SaveHistory(ctx context.Context, h *models.DocumentHistory) error {
	h.ID = primitive.NewObjectID()
	h.CreatedAt = time.Now()
	_, err := r.historyCol().InsertOne(ctx, h)
	return err
}

func (r *DocumentRepo) GetHistory(ctx context.Context, docID primitive.ObjectID) ([]models.DocumentHistory, error) {
	opts := options.Find().SetSort(bson.D{{Key: "version", Value: -1}}).SetLimit(50).SetProjection(bson.M{"content": 0})
	cursor, err := r.historyCol().Find(ctx, bson.M{"documentId": docID}, opts)
	if err != nil {
		return nil, err
	}
	var history []models.DocumentHistory
	return history, cursor.All(ctx, &history)
}

func (r *DocumentRepo) GetHistoryVersion(ctx context.Context, docID primitive.ObjectID, version int) (*models.DocumentHistory, error) {
	var h models.DocumentHistory
	err := r.historyCol().FindOne(ctx, bson.M{"documentId": docID, "version": version}).Decode(&h)
	return &h, err
}

func (r *DocumentRepo) Search(ctx context.Context, query string, projectID *primitive.ObjectID) ([]models.Document, error) {
	filter := bson.M{
		"$text":  bson.M{"$search": query},
		"status": models.DocPublished,
	}
	if projectID != nil {
		filter["projectId"] = projectID
	}
	opts := options.Find().SetProjection(bson.M{"content": 0}).SetLimit(20)
	cursor, err := r.col().Find(ctx, filter, opts)
	if err != nil {
		return nil, err
	}
	var docs []models.Document
	return docs, cursor.All(ctx, &docs)
}

func (r *DocumentRepo) AttachFile(ctx context.Context, docID, fileID primitive.ObjectID) error {
	_, err := r.col().UpdateOne(ctx,
		bson.M{"_id": docID},
		bson.M{
			"$addToSet": bson.M{"attachedFiles": fileID},
			"$set":      bson.M{"updatedAt": time.Now()},
		},
	)
	return err
}

func (r *DocumentRepo) IncrementViewCount(ctx context.Context, id primitive.ObjectID) {
	r.col().UpdateOne(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"viewCount": 1}})
}
