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

type ProjectRepo struct{}

func (r *ProjectRepo) col() *mongo.Collection { return Col("projects") }

func (r *ProjectRepo) Create(ctx context.Context, p *models.Project) error {
	p.ID = primitive.NewObjectID()
	p.CreatedAt = time.Now()
	p.UpdatedAt = time.Now()
	_, err := r.col().InsertOne(ctx, p)
	return err
}

func (r *ProjectRepo) FindByID(ctx context.Context, id primitive.ObjectID) (*models.Project, error) {
	var p models.Project
	err := r.col().FindOne(ctx, bson.M{"_id": id, "status": bson.M{"$ne": models.ProjectDeleted}}).Decode(&p)
	if err != nil {
		return nil, err
	}
	return &p, nil
}

func (r *ProjectRepo) FindByUserID(ctx context.Context, userID primitive.ObjectID) ([]models.Project, error) {
	filter := bson.M{
		"$or": []bson.M{
			{"ownerId": userID},
			{"members.userId": userID},
		},
		"status": bson.M{"$ne": models.ProjectDeleted},
	}
	opts := options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}})
	cursor, err := r.col().Find(ctx, filter, opts)
	if err != nil {
		return nil, err
	}
	var projects []models.Project
	return projects, cursor.All(ctx, &projects)
}

func (r *ProjectRepo) Update(ctx context.Context, id primitive.ObjectID, update bson.M) error {
	update["updatedAt"] = time.Now()
	_, err := r.col().UpdateOne(ctx, bson.M{"_id": id}, bson.M{"$set": update})
	return err
}

func (r *ProjectRepo) AddMember(ctx context.Context, projectID primitive.ObjectID, member models.ProjectMember) error {
	member.JoinedAt = time.Now()
	_, err := r.col().UpdateOne(ctx,
		bson.M{"_id": projectID},
		bson.M{
			"$push": bson.M{"members": member},
			"$set":  bson.M{"updatedAt": time.Now()},
		},
	)
	return err
}

func (r *ProjectRepo) RemoveMember(ctx context.Context, projectID, userID primitive.ObjectID) error {
	_, err := r.col().UpdateOne(ctx,
		bson.M{"_id": projectID},
		bson.M{
			"$pull": bson.M{"members": bson.M{"userId": userID}},
			"$set":  bson.M{"updatedAt": time.Now()},
		},
	)
	return err
}

func (r *ProjectRepo) FindChildren(ctx context.Context, parentID primitive.ObjectID) ([]models.Project, error) {
	filter := bson.M{"parentId": parentID, "status": bson.M{"$ne": models.ProjectDeleted}}
	opts := options.Find().SetSort(bson.D{{Key: "name", Value: 1}})
	cursor, err := r.col().Find(ctx, filter, opts)
	if err != nil {
		return nil, err
	}
	var projects []models.Project
	return projects, cursor.All(ctx, &projects)
}

func (r *ProjectRepo) FindRoots(ctx context.Context, userID primitive.ObjectID) ([]models.Project, error) {
	filter := bson.M{
		"$or": []bson.M{
			{"ownerId": userID},
			{"members.userId": userID},
		},
		"parentId": bson.M{"$exists": false},
		"status":   bson.M{"$ne": models.ProjectDeleted},
	}
	opts := options.Find().SetSort(bson.D{{Key: "name", Value: 1}})
	cursor, err := r.col().Find(ctx, filter, opts)
	if err != nil {
		return nil, err
	}
	var projects []models.Project
	return projects, cursor.All(ctx, &projects)
}

func (r *ProjectRepo) UpdateMemberRole(ctx context.Context, projectID, userID primitive.ObjectID, role models.MemberRole) error {
	_, err := r.col().UpdateOne(ctx,
		bson.M{"_id": projectID, "members.userId": userID},
		bson.M{"$set": bson.M{"members.$.role": role, "updatedAt": time.Now()}},
	)
	return err
}
