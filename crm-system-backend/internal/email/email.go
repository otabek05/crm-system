package email

import (
	"bytes"
	"fmt"
	"log"
	"net/smtp"
	"text/template"

	"crm-system-backend/config"
)

// ── Types ──────────────────────────────────────────────────────────────────────

type MetaRow struct {
	Label string
	Value string
}

type Data struct {
	EventType string
	Title     string
	Message   string
	ActionURL string   // may be empty
	Meta      []MetaRow // optional key-value metadata table
	Reason    string   // footer context ("You are receiving this because…")
}

// ── HTML template (GitHub-inspired) ───────────────────────────────────────────

var htmlTpl = template.Must(template.New("email").Parse(`<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
</head>
<body style="margin:0;padding:0;background:#f6f8fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px">
<tr><td align="center">
<table width="100%" style="max-width:600px">

  <!-- Brand header -->
  <tr>
    <td style="padding-bottom:16px">
      <table cellpadding="0" cellspacing="0">
        <tr>
          <td style="width:6px;height:20px;background:linear-gradient(180deg,#1e3a8a,#4c1d95);border-radius:3px;margin-right:10px"></td>
          <td style="padding-left:10px">
            <span style="font-size:0.8rem;font-weight:700;color:#1e3a8a;letter-spacing:0.04em;text-transform:uppercase">대륙 프로젝트 매니저</span>
          </td>
        </tr>
      </table>
    </td>
  </tr>

  <!-- Main card -->
  <tr>
    <td style="background:#ffffff;border:1px solid #d0d7de;border-radius:6px;overflow:hidden">

      <!-- Event type bar -->
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="background:#f6f8fa;border-bottom:1px solid #d0d7de;padding:10px 24px">
            <span style="font-size:0.72rem;font-weight:600;color:#57606a;letter-spacing:0.06em;text-transform:uppercase">{{.EventType}}</span>
          </td>
        </tr>

        <!-- Title -->
        <tr>
          <td style="padding:20px 24px 8px">
            <h1 style="margin:0;font-size:1.125rem;font-weight:600;color:#1f2328;line-height:1.4">{{.Title}}</h1>
          </td>
        </tr>

        <!-- Message -->
        <tr>
          <td style="padding:8px 24px 20px">
            <p style="margin:0;font-size:0.875rem;color:#57606a;line-height:1.65;white-space:pre-wrap">{{.Message}}</p>
          </td>
        </tr>

        <!-- Metadata table -->
        {{if .Meta}}
        <tr>
          <td style="padding:0 24px 20px">
            <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #d0d7de;border-radius:6px;overflow:hidden;font-size:0.8125rem;border-collapse:collapse">
              {{range .Meta}}
              <tr>
                <td style="padding:7px 14px;background:#f6f8fa;border-bottom:1px solid #eaeef2;font-weight:600;color:#1f2328;width:110px;vertical-align:top">{{.Label}}</td>
                <td style="padding:7px 14px;border-bottom:1px solid #eaeef2;color:#57606a">{{.Value}}</td>
              </tr>
              {{end}}
            </table>
          </td>
        </tr>
        {{end}}

        <!-- Action button -->
        {{if .ActionURL}}
        <tr>
          <td style="padding:0 24px 24px">
            <a href="{{.ActionURL}}"
               style="display:inline-block;background:#1f6feb;color:#ffffff;padding:8px 20px;border-radius:6px;text-decoration:none;font-weight:600;font-size:0.8125rem;border:1px solid rgba(31,111,235,0.4)">
              업무 보기 &rarr;
            </a>
          </td>
        </tr>
        {{end}}

      </table>
    </td>
  </tr>

  <!-- Footer -->
  <tr>
    <td style="padding:20px 4px 0">
      <p style="margin:0;font-size:0.75rem;color:#8c959f;line-height:1.65">
        {{if .Reason}}<span style="color:#57606a">{{.Reason}}</span><br>{{end}}
        이 이메일은 대륙 프로젝트 매니저에서 자동으로 발송되었습니다.
        알림을 끄려면 계정 설정에서 이메일 수신을 비활성화하세요.
      </p>
    </td>
  </tr>

</table>
</td></tr>
</table>
</body>
</html>`))

// ── Core send functions ────────────────────────────────────────────────────────

// Send delivers a single HTML email. No-op when SMTP_HOST is not configured.
func Send(to, subject string, d Data) {
	cfg := config.App
	if cfg == nil || cfg.SMTPHost == "" {
		return
	}

	var buf bytes.Buffer
	if err := htmlTpl.Execute(&buf, d); err != nil {
		log.Printf("email: template error: %v", err)
		return
	}

	headers := fmt.Sprintf(
		"From: %s\r\nTo: %s\r\nSubject: %s\r\nMIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n",
		cfg.SMTPFrom, to, subject,
	)
	msg := []byte(headers + buf.String())

	addr := fmt.Sprintf("%s:%s", cfg.SMTPHost, cfg.SMTPPort)
	var auth smtp.Auth
	if cfg.SMTPUser != "" {
		auth = smtp.PlainAuth("", cfg.SMTPUser, cfg.SMTPPass, cfg.SMTPHost)
	}

	if err := smtp.SendMail(addr, auth, cfg.SMTPFrom, []string{to}, msg); err != nil {
		log.Printf("email: failed to send to %s: %v", to, err)
	}
}

// SendAsync wraps Send in a goroutine so it never blocks the caller.
func SendAsync(to, subject string, d Data) {
	go Send(to, subject, d)
}

// ── Event helpers ──────────────────────────────────────────────────────────────

// TaskAssigned notifies a user that a task was assigned to them.
// meta is an optional list of metadata rows (project, priority, due date, etc.).
func TaskAssigned(to, taskTitle, assignerName, taskURL string, meta ...MetaRow) {
	SendAsync(to, "업무 할당: "+taskTitle, Data{
		EventType: "업무 할당",
		Title:     taskTitle,
		Message: assignerName + "님이 회원님에게 다음 업무를 할당했습니다.\n" +
			"업무를 확인하고 진행 상황을 업데이트해 주시기 바랍니다.",
		ActionURL: taskURL,
		Meta:      meta,
		Reason:    "담당자로 지정되어 이 알림을 받고 있습니다.",
	})
}

// ReviewRequested notifies assignees that a review has been requested.
func ReviewRequested(to, taskTitle, requesterName, taskURL string, meta ...MetaRow) {
	SendAsync(to, "검토 요청: "+taskTitle, Data{
		EventType: "검토 요청",
		Title:     taskTitle,
		Message: requesterName + "님이 다음 업무에 대한 검토를 요청했습니다.\n" +
			"업무 내용을 검토한 후 승인하거나 수정 사항을 남겨 주세요.",
		ActionURL: taskURL,
		Meta:      meta,
		Reason:    "이 프로젝트의 멤버이기 때문에 이 알림을 받고 있습니다.",
	})
}

// ReviewSubmitted notifies the task owner and assignees of a review decision.
func ReviewSubmitted(to, taskTitle, reviewerName, decision, comment, taskURL string, meta ...MetaRow) {
	var eventType, headline string
	if decision == "approved" {
		eventType = "검토 승인"
		headline = reviewerName + "님이 다음 업무를 승인했습니다."
	} else {
		eventType = "수정 요청"
		headline = reviewerName + "님이 다음 업무에 수정을 요청했습니다."
	}
	msg := headline
	if comment != "" {
		msg += "\n\n검토 의견:\n" + comment
	}
	SendAsync(to, eventType+": "+taskTitle, Data{
		EventType: eventType,
		Title:     taskTitle,
		Message:   msg,
		ActionURL: taskURL,
		Meta:      meta,
		Reason:    "업무의 담당자 또는 생성자이기 때문에 이 알림을 받고 있습니다.",
	})
}

// TaskCreated notifies project members of a newly created task.
func TaskCreated(to, taskTitle, creatorName, projectName, taskURL string, meta ...MetaRow) {
	SendAsync(to, "새 업무: "+taskTitle, Data{
		EventType: "새 업무",
		Title:     taskTitle,
		Message:   creatorName + "님이 " + projectName + " 프로젝트에 새 업무를 등록했습니다.",
		ActionURL: taskURL,
		Meta:      meta,
		Reason:    "이 프로젝트의 멤버이기 때문에 이 알림을 받고 있습니다.",
	})
}
