package main

import (
	"log"

	"crm-system-backend/config"
	"crm-system-backend/internal/repository"
	"crm-system-backend/internal/router"

	"github.com/gin-gonic/gin"
)

func main() {
	config.Load()
	repository.Connect()
	repository.SeedAdmin("wonkyoung@daeryuk.org", "public", "관리자")
	repository.SeedOrganization("우리 회사", "조직의 프로젝트와 문서를 관리합니다")
	repository.SeedReportTemplates()

	r := gin.Default()
	router.Setup(r)

	log.Printf("server starting on :%s", config.App.Port)
	if err := r.Run(":" + config.App.Port); err != nil {
		log.Fatalf("server error: %v", err)
	}
}
