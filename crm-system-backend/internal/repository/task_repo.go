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

type TaskRepo struct{}

func (r *TaskRepo) col() *mongo.Collection { return Col("tasks") }

func (r *TaskRepo) Create(ctx context.Context, t *models.Task) error {
	t.ID = primitive.NewObjectID()
	t.CreatedAt = time.Now()
	t.UpdatedAt = time.Now()
	if t.Tags == nil {
		t.Tags = []string{}
	}
	if t.AssignedTo == nil {
		t.AssignedTo = []primitive.ObjectID{}
	}
	if t.Subtasks == nil {
		t.Subtasks = []primitive.ObjectID{}
	}
	if t.AttachedDocuments == nil {
		t.AttachedDocuments = []primitive.ObjectID{}
	}
	if t.Comments == nil {
		t.Comments = []models.TaskComment{}
	}
	if t.Checklist == nil {
		t.Checklist = []models.ChecklistItem{}
	}
	if t.ReviewRequests == nil {
		t.ReviewRequests = []models.ReviewRequest{}
	}
	if t.AttachedFiles == nil {
		t.AttachedFiles = []primitive.ObjectID{}
	}
	if t.Activities == nil {
		t.Activities = []models.ActivityEvent{}
	}
	_, err := r.col().InsertOne(ctx, t)
	return err
}

func (r *TaskRepo) FindByID(ctx context.Context, id primitive.ObjectID) (*models.Task, error) {
	var t models.Task
	err := r.col().FindOne(ctx, bson.M{"_id": id}).Decode(&t)
	if err != nil {
		return nil, err
	}
	return &t, nil
}

func (r *TaskRepo) FindByProject(ctx context.Context, projectID primitive.ObjectID, status, assignee string) ([]models.Task, error) {
	filter := bson.M{"projectId": projectID}
	if status != "" {
		filter["status"] = status
	}
	if assignee != "" {
		aid, err := primitive.ObjectIDFromHex(assignee)
		if err == nil {
			filter["assignedTo"] = aid
		}
	}
	opts := options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}})
	cursor, err := r.col().Find(ctx, filter, opts)
	if err != nil {
		return nil, err
	}
	var tasks []models.Task
	return tasks, cursor.All(ctx, &tasks)
}

func (r *TaskRepo) Update(ctx context.Context, id primitive.ObjectID, update bson.M) error {
	update["updatedAt"] = time.Now()
	_, err := r.col().UpdateOne(ctx, bson.M{"_id": id}, bson.M{"$set": update})
	return err
}

func (r *TaskRepo) Delete(ctx context.Context, id primitive.ObjectID) error {
	_, err := r.col().DeleteOne(ctx, bson.M{"_id": id})
	return err
}

func (r *TaskRepo) AddComment(ctx context.Context, taskID primitive.ObjectID, comment models.TaskComment) error {
	comment.ID = primitive.NewObjectID()
	comment.CreatedAt = time.Now()
	_, err := r.col().UpdateOne(ctx,
		bson.M{"_id": taskID},
		bson.M{
			"$push": bson.M{"comments": comment},
			"$set":  bson.M{"updatedAt": time.Now()},
		},
	)
	return err
}

func (r *TaskRepo) PushReviewRequest(ctx context.Context, taskID primitive.ObjectID, req models.ReviewRequest) error {
	_, err := r.col().UpdateOne(ctx,
		bson.M{"_id": taskID},
		bson.M{
			"$push": bson.M{"reviewRequests": req},
			"$set":  bson.M{"updatedAt": time.Now()},
		},
	)
	return err
}

func (r *TaskRepo) UpdateLatestReview(ctx context.Context, taskID, reviewerID primitive.ObjectID, decision, comment string, at time.Time) error {
	_, err := r.col().UpdateOne(ctx,
		bson.M{"_id": taskID, "reviewRequests.status": models.ReviewPending},
		bson.M{"$set": bson.M{
			"reviewRequests.$.reviewedBy": reviewerID,
			"reviewRequests.$.reviewedAt": at,
			"reviewRequests.$.status":     decision,
			"reviewRequests.$.comment":    comment,
			"updatedAt":                   time.Now(),
		}},
	)
	return err
}

func (r *TaskRepo) AddFile(ctx context.Context, taskID, fileID primitive.ObjectID) error {
	_, err := r.col().UpdateOne(ctx,
		bson.M{"_id": taskID},
		bson.M{
			"$addToSet": bson.M{"attachedFiles": fileID},
			"$set":      bson.M{"updatedAt": time.Now()},
		},
	)
	return err
}

func (r *TaskRepo) PushActivity(ctx context.Context, taskID primitive.ObjectID, evt models.ActivityEvent) error {
	evt.ID = primitive.NewObjectID()
	if evt.CreatedAt.IsZero() {
		evt.CreatedAt = time.Now()
	}
	_, err := r.col().UpdateOne(ctx,
		bson.M{"_id": taskID},
		bson.M{
			"$push": bson.M{"activities": evt},
			"$set":  bson.M{"updatedAt": time.Now()},
		},
	)
	return err
}

func (r *TaskRepo) DeleteComment(ctx context.Context, taskID, commentID primitive.ObjectID) error {
	_, err := r.col().UpdateOne(ctx,
		bson.M{"_id": taskID},
		bson.M{
			"$pull": bson.M{"comments": bson.M{"_id": commentID}},
			"$set":  bson.M{"updatedAt": time.Now()},
		},
	)
	return err
}

func (r *TaskRepo) RemoveFile(ctx context.Context, taskID, fileID primitive.ObjectID) error {
	_, err := r.col().UpdateOne(ctx,
		bson.M{"_id": taskID},
		bson.M{
			"$pull": bson.M{"attachedFiles": fileID},
			"$set":  bson.M{"updatedAt": time.Now()},
		},
	)
	return err
}

// NextNumber atomically increments a per-project task counter and returns the next number.
func (r *TaskRepo) NextNumber(ctx context.Context, projectID primitive.ObjectID) int {
	counters := Col("counters")
	key := projectID.Hex() + "_tasks"
	opts := options.FindOneAndUpdate().SetUpsert(true).SetReturnDocument(options.After)
	var doc struct {
		Seq int `bson:"seq"`
	}
	err := counters.FindOneAndUpdate(ctx,
		bson.M{"_id": key},
		bson.M{"$inc": bson.M{"seq": 1}},
		opts,
	).Decode(&doc)
	if err != nil {
		return 1
	}
	return doc.Seq
}
