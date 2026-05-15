package router

import (
	"net/http"
	"os"
	"path/filepath"

	"crm-system-backend/internal/auth"
	"crm-system-backend/internal/handlers"
	"crm-system-backend/internal/middleware"

	"github.com/gin-gonic/gin"
)

func Setup(r *gin.Engine) {
	r.Use(middleware.CORS())

	// Public media endpoint — no auth, serves files inline (images, videos, PDFs in <img>/<video> tags)
	pubFileH := handlers.NewFileHandler()
	r.GET("/media/:fileId", pubFileH.PublicInline)

	api := r.Group("/api/v1")

	// Public auth routes
	authH := handlers.NewAuthHandler()
	authR := api.Group("/auth")
	{
		authR.POST("/register", authH.Register)
		authR.POST("/login", authH.Login)
		authR.POST("/refresh", authH.Refresh)
		authR.POST("/bootstrap-admin", authH.BootstrapAdmin) // one-time use: promote first admin
	}

	// Protected routes
	protected := api.Group("/")
	protected.Use(auth.Middleware())

	// Users
	userH := handlers.NewUserHandler()
	users := protected.Group("/users")
	{
		users.GET("/me", userH.Me)
		users.PUT("/me", userH.UpdateMe)
		users.PUT("/me/preferences", userH.UpdatePreferences)
		users.DELETE("/me", userH.Delete)
		users.GET("/search", userH.Search)
		users.GET("/batch", userH.BatchGet)
		users.GET("/:id", userH.GetByID)
	}

	// Projects
	projectH := handlers.NewProjectHandler()
	projects := protected.Group("/projects")
	{
		projects.GET("", projectH.List)
		projects.POST("", projectH.Create)
		projects.GET("/:projectId", projectH.Get)
		projects.PUT("/:projectId", projectH.Update)
		projects.DELETE("/:projectId", projectH.Delete)
		projects.GET("/:projectId/children", projectH.GetChildren)
		projects.POST("/:projectId/members", projectH.AddMember)
		projects.PUT("/:projectId/members/:userId", projectH.UpdateMemberRole)
		projects.DELETE("/:projectId/members/:userId", projectH.RemoveMember)
	}

	// Documents
	docH := handlers.NewDocumentHandler()
	fileH := handlers.NewFileHandler()
	docs := protected.Group("/documents")
	{
		docs.GET("", docH.List)
		docs.POST("", docH.Create)
		docs.GET("/search", docH.Search)
		docs.GET("/:docId", docH.Get)
		docs.PUT("/:docId", docH.Update)
		docs.DELETE("/:docId", docH.Delete)
		docs.GET("/:docId/versions", docH.GetVersions)
		docs.GET("/:docId/files", fileH.ListByDocument)
	}

	// Tasks
	taskH := handlers.NewTaskHandler()
	tasks := protected.Group("/tasks")
	{
		tasks.GET("", taskH.List)
		tasks.POST("", taskH.Create)
		tasks.GET("/:taskId", taskH.Get)
		tasks.PUT("/:taskId", taskH.Update)
		tasks.DELETE("/:taskId", taskH.Delete)
		tasks.POST("/:taskId/comments", taskH.AddComment)
		tasks.DELETE("/:taskId/comments/:commentId", taskH.DeleteComment)
		tasks.PUT("/:taskId/checklist", taskH.UpdateChecklist)
		tasks.POST("/:taskId/request-review", taskH.RequestReview)
		tasks.POST("/:taskId/review", taskH.SubmitReview)
		tasks.POST("/:taskId/files", taskH.AttachFile)
		tasks.DELETE("/:taskId/files/:fileId", taskH.DetachFile)
	}

	// Calendar
	calH := handlers.NewCalendarHandler()
	events := protected.Group("/events")
	{
		events.GET("", calH.List)
		events.POST("", calH.Create)
		events.GET("/:eventId", calH.Get)
		events.PUT("/:eventId", calH.Update)
		events.DELETE("/:eventId", calH.Delete)
		events.POST("/:eventId/attend", calH.UpdateAttendance)
	}

	// Reports
	reportH := handlers.NewReportHandler()
	reports := protected.Group("/reports")
	{
		reports.GET("", reportH.List)
		reports.POST("", reportH.Create)
		reports.GET("/:reportId", reportH.Get)
		reports.PUT("/:reportId", reportH.Update)
		reports.DELETE("/:reportId", reportH.Delete)
	}

	// Report Templates
	tplH := handlers.NewReportTemplateHandler()
	reportTpls := protected.Group("/report-templates")
	{
		reportTpls.GET("", tplH.List)
		reportTpls.POST("", tplH.Create)
		reportTpls.PUT("/:id", tplH.Update)
		reportTpls.DELETE("/:id", tplH.Delete)
	}

	// Notifications
	notifH := handlers.NewNotificationHandler()
	notifs := protected.Group("/notifications")
	{
		notifs.GET("", notifH.List)
		notifs.PUT("/:id/read", notifH.MarkRead)
		notifs.POST("/read-all", notifH.MarkAllRead)
	}

	// Organization
	orgH := handlers.NewOrgHandler()
	protected.GET("/org", orgH.Get)
	protected.PUT("/org", orgH.Update)

	// Maintenance
	maintenanceH := handlers.NewMaintenanceHandler()
	maintenance := protected.Group("/maintenance")
	{
		maintenance.GET("", maintenanceH.List)
		maintenance.POST("", maintenanceH.Create)
		maintenance.GET("/:maintenanceId", maintenanceH.Get)
		maintenance.PUT("/:maintenanceId", maintenanceH.Update)
		maintenance.DELETE("/:maintenanceId", maintenanceH.Delete)
		maintenance.POST("/:maintenanceId/comments", maintenanceH.AddComment)
		maintenance.PUT("/:maintenanceId/reviewers", maintenanceH.UpdateReviewers)
		maintenance.POST("/:maintenanceId/files", maintenanceH.AttachFile)
		maintenance.GET("/:maintenanceId/files", maintenanceH.ListFiles)
	}

	// Maintenance WebSocket
	wsMaintH := handlers.NewMaintenanceHandler()
	api.GET("/ws/maintenance/:maintenanceId", wsMaintH.WS)

	// Notification WebSocket — auth via ?token= query param
	wsNotifH := handlers.NewNotificationHandler()
	api.GET("/ws/notifications", auth.Middleware(), wsNotifH.WS)

	// Admin routes (admin role required)
	adminH := handlers.NewAdminHandler()
	admin := protected.Group("/admin")
	admin.Use(auth.AdminMiddleware())
	{
		admin.GET("/users", adminH.ListUsers)
		admin.POST("/users", adminH.CreateUser)
		admin.PUT("/users/:id/role", adminH.UpdateUserRole)
		admin.DELETE("/users/:id", adminH.DeleteUser)
		admin.PATCH("/users/:id", adminH.UpdateUser)
	}

	// Files
	files := protected.Group("/files")
	{
		files.POST("/upload", fileH.Upload)
		files.GET("/:fileId", fileH.GetMetadata)
		files.GET("/:fileId/download", fileH.Download)
		files.DELETE("/:fileId", fileH.Delete)
	}

	// Serve frontend static files if ./web directory exists
	webDir := "./web"
	if info, err := os.Stat(webDir); err == nil && info.IsDir() {
		r.Static("/assets", filepath.Join(webDir, "assets"))
		r.StaticFile("/favicon.ico", filepath.Join(webDir, "favicon.ico"))
		// SPA fallback — all non-API routes serve index.html
		r.NoRoute(func(c *gin.Context) {
			c.File(filepath.Join(webDir, "index.html"))
		})
	}
	_ = http.StatusOK
}
