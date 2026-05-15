package handlers

import (
	"errors"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

func parseObjectID(s string) (primitive.ObjectID, error) {
	id, err := primitive.ObjectIDFromHex(s)
	if err != nil {
		return primitive.NilObjectID, errors.New("invalid id")
	}
	return id, nil
}
