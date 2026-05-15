package models

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

type UserRole string
type UserStatus string

const (
	RoleUser     UserRole = "user"
	RoleAdmin    UserRole = "admin"
	RoleEmployee UserRole = "employee"

	StatusActive    UserStatus = "active"
	StatusInactive  UserStatus = "inactive"
	StatusSuspended UserStatus = "suspended"
)

// NotifPrefs holds per-event-type notification toggles.
type NotifPrefs struct {
	Enabled          bool `bson:"enabled" json:"enabled"`
	NewIssue         bool `bson:"newIssue" json:"newIssue"`
	IssueComment     bool `bson:"issueComment" json:"issueComment"`
	NewTask          bool `bson:"newTask" json:"newTask"`
	TaskAssigned     bool `bson:"taskAssigned" json:"taskAssigned"`
	NewCalendarEvent bool `bson:"newCalendarEvent" json:"newCalendarEvent"`
	NewDocument      bool `bson:"newDocument" json:"newDocument"`
	NewMember        bool `bson:"newMember" json:"newMember"`
}

func DefaultNotifPrefs() NotifPrefs {
	return NotifPrefs{
		Enabled:          true,
		NewIssue:         true,
		IssueComment:     true,
		NewTask:          true,
		TaskAssigned:     true,
		NewCalendarEvent: true,
		NewDocument:      false, // off by default to reduce noise
		NewMember:        true,
	}
}

type UserPreferences struct {
	Theme         string     `bson:"theme" json:"theme"`
	Notifications NotifPrefs `bson:"notifications" json:"notifications"`
	EmailDigest   string     `bson:"emailDigest" json:"emailDigest"`
	Timezone      string     `bson:"timezone" json:"timezone"`
}

type User struct {
	ID          primitive.ObjectID `bson:"_id,omitempty" json:"id"`
	Email       string             `bson:"email" json:"email"`
	Password    string             `bson:"password" json:"-"`
	Name        string             `bson:"name" json:"name"`
	AvatarURL   string             `bson:"avatarUrl,omitempty" json:"avatarUrl,omitempty"`
	Bio         string             `bson:"bio,omitempty" json:"bio,omitempty"`
	Occupation  string             `bson:"occupation,omitempty" json:"occupation,omitempty"`
	Department  string             `bson:"department,omitempty" json:"department,omitempty"`
	Phone       string             `bson:"phone,omitempty" json:"phone,omitempty"`
	Role        UserRole           `bson:"role" json:"role"`
	Status      UserStatus         `bson:"status" json:"status"`
	Preferences UserPreferences    `bson:"preferences" json:"preferences"`
	CreatedAt   time.Time          `bson:"createdAt" json:"createdAt"`
	UpdatedAt   time.Time          `bson:"updatedAt" json:"updatedAt"`
	LastLoginAt *time.Time         `bson:"lastLoginAt,omitempty" json:"lastLoginAt,omitempty"`
}

type UserPublic struct {
	ID         primitive.ObjectID `json:"id"`
	Email      string             `json:"email"`
	Name       string             `json:"name"`
	AvatarURL  string             `json:"avatarUrl,omitempty"`
	Bio        string             `json:"bio,omitempty"`
	Occupation string             `json:"occupation,omitempty"`
	Department string             `json:"department,omitempty"`
	Phone      string             `json:"phone,omitempty"`
	Role       UserRole           `json:"role"`
}

func (u *User) ToPublic() UserPublic {
	return UserPublic{
		ID:         u.ID,
		Email:      u.Email,
		Name:       u.Name,
		AvatarURL:  u.AvatarURL,
		Bio:        u.Bio,
		Occupation: u.Occupation,
		Department: u.Department,
		Phone:      u.Phone,
		Role:       u.Role,
	}
}
