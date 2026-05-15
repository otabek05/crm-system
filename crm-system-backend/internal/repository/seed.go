package repository

import (
	"context"
	"log"
	"time"

	"crm-system-backend/internal/auth"
	"crm-system-backend/internal/models"

	"go.mongodb.org/mongo-driver/bson"
)

// SeedAdmin creates the default admin user if no users exist in the database.
func SeedAdmin(email, password, name string) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	count, err := Col("users").CountDocuments(ctx, bson.M{})
	if err != nil || count > 0 {
		return
	}

	hashed, err := auth.HashPassword(password)
	if err != nil {
		log.Printf("seed: failed to hash password: %v", err)
		return
	}

	repo := &UserRepo{}
	user := &models.User{
		Name:  name,
		Email: email,
		Password: hashed,
		Role:   models.RoleAdmin,
		Status: models.StatusActive,
		Preferences: models.UserPreferences{
			Theme:         "light",
			Notifications: models.DefaultNotifPrefs(),
			EmailDigest:   "weekly",
			Timezone:      "Asia/Seoul",
		},
	}

	if err := repo.Create(ctx, user); err != nil {
		log.Printf("seed: failed to create admin: %v", err)
		return
	}

	log.Printf("seed: admin created — %s", email)
}

// SeedReportTemplates always replaces the default report templates on startup
// so content stays up to date (emoji-free, correct heading spacing, etc.).
// Only isDefault=true templates are touched; user-created templates are left alone.
func SeedReportTemplates() {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	col := Col("report_templates")
	// Remove stale defaults and re-insert fresh ones every startup
	if _, err := col.DeleteMany(ctx, bson.M{"isDefault": true}); err != nil {
		log.Printf("seed: failed to remove stale default templates: %v", err)
		return
	}

	now := time.Now()
	defaults := []interface{}{
		bson.M{
			"name": "주간 업무 보고서", "icon": "", "isDefault": true,
			"desc": "완료·진행·계획·블로커", "createdAt": now, "updatedAt": now,
			"content": "# {제목}\n\n## 이번 주 완료 사항\n-\n\n## 진행 중\n-\n\n## 이번 주 계획\n{이전_다음주_계획}\n\n## 다음 주 계획\n-\n\n## 블로커\n-\n\n## 지표 / 메모\n-\n",
		},
		bson.M{
			"name": "월간 성과 보고서", "icon": "", "isDefault": true,
			"desc": "목표·달성·지표·다음 달 계획", "createdAt": now, "updatedAt": now,
			"content": "# {제목} — {월}\n\n## 이번 달 목표\n-\n\n## 달성 사항\n-\n\n## 주요 지표\n\n| 지표 | 목표 | 실적 | 달성률 |\n|------|------|------|--------|\n|      |      |      |        |\n\n## 미달 항목 및 원인\n-\n\n## 다음 달 계획\n-\n\n## 기타 의견\n-\n",
		},
		bson.M{
			"name": "팀 회의록", "icon": "", "isDefault": true,
			"desc": "안건·결정 사항·액션 아이템", "createdAt": now, "updatedAt": now,
			"content": "# {제목} — {날짜}\n\n**일시:** {날짜}  \n**참석자:**\n\n---\n\n## 안건\n1.\n2.\n\n## 결정 사항\n-\n\n## 액션 아이템\n\n| 담당자 | 내용 | 기한 |\n|--------|------|------|\n|        |      |      |\n\n## 기타\n-\n",
		},
		bson.M{
			"name": "프로젝트 현황 보고", "icon": "", "isDefault": true,
			"desc": "진행률·리스크·일정", "createdAt": now, "updatedAt": now,
			"content": "# {제목} — {날짜}\n\n## 전체 진행률\n>\n\n## 완료된 마일스톤\n-\n\n## 현재 진행 중\n-\n\n## 리스크\n\n| 구분 | 내용 | 영향도 | 대응 방안 |\n|------|------|--------|----------|\n|      |      | 상/중/하 |           |\n\n## 향후 일정\n-\n\n## 종합 의견\n-\n",
		},
		bson.M{
			"name": "표 형식 보고서", "icon": "", "isDefault": true,
			"desc": "업무·지표·일정·리스크를 표로 정리", "createdAt": now, "updatedAt": now,
			"content": "# {제목} — {날짜}\n\n## 업무 현황\n\n| 번호 | 업무명 | 상태 | 완료율 | 마감일 | 비고 |\n|------|--------|------|--------|--------|------|\n| 1 |  | 진행 중 | 0% |  |  |\n| 2 |  | 할 일 | - |  |  |\n| 3 |  | 완료 | 100% |  |  |\n\n## 주요 지표\n\n| 지표명 | 목표 | 실적 | 달성률 | 전주 대비 |\n|--------|------|------|--------|----------|\n|  |  |  |  |  |\n\n## 일정 현황\n\n| 일자 | 일정 | 장소 / 링크 | 참석자 | 결과 |\n|------|------|------------|--------|------|\n|  |  |  |  |  |\n\n## 리스크 / 블로커\n\n| 구분 | 내용 | 영향도 | 대응 방안 | 담당자 |\n|------|------|--------|-----------|--------|\n|  |  | 상 / 중 / 하 |  |  |\n",
		},
		bson.M{
			"name": "목록+표 혼합 보고서", "icon": "", "isDefault": true,
			"desc": "목록과 표를 함께 사용하는 혼합 형식", "createdAt": now, "updatedAt": now,
			"content": "# {제목} — {날짜}\n\n## 이번 주 완료\n-\n\n## 진행 중\n\n| 업무명 | 진행률 | 마감일 | 담당자 |\n|--------|--------|--------|--------|\n|  | 0% |  |  |\n\n## 다음 주 계획\n{이전_다음주_계획}\n\n## 주요 지표\n\n| 지표 | 목표 | 실적 | 달성률 |\n|------|------|------|--------|\n|  |  |  |  |\n\n## 이슈 / 리스크\n-\n\n## 기타 메모\n-\n",
		},
		bson.M{
			"name": "빈 문서", "icon": "", "isDefault": true,
			"desc": "직접 작성하는 빈 보고서", "createdAt": now, "updatedAt": now,
			"content": "# {제목}\n\n",
		},
	}

	if _, err := col.InsertMany(ctx, defaults); err != nil {
		log.Printf("seed: failed to seed report templates: %v", err)
		return
	}
	log.Printf("seed: %d report templates seeded", len(defaults))
}
