package handlers

import (
	"log"

	"github.com/gin-gonic/gin"
)

type Response struct {
	StatusCode int    `json:"statusCode"`
	Message    string `json:"message"`
	Data       any    `json:"data"`
}

func OK(c *gin.Context, message string, data any) {
	c.JSON(200, Response{StatusCode: 200, Message: message, Data: data})
}

func Created(c *gin.Context, message string, data any) {
	c.JSON(201, Response{StatusCode: 201, Message: message, Data: data})
}

func BadRequest(c *gin.Context, message string) {
	c.JSON(400, Response{StatusCode: 400, Message: message, Data: nil})
}

func Unauthorized(c *gin.Context, message string) {
	c.JSON(401, Response{StatusCode: 401, Message: message, Data: nil})
}

func Forbidden(c *gin.Context, message string) {
	c.JSON(403, Response{StatusCode: 403, Message: message, Data: nil})
}

func NotFound(c *gin.Context, message string) {
	c.JSON(404, Response{StatusCode: 404, Message: message, Data: nil})
}

func Conflict(c *gin.Context, message string) {
	c.JSON(409, Response{StatusCode: 409, Message: message, Data: nil})
}

func ServerError(c *gin.Context, message string) {
	c.JSON(500, Response{StatusCode: 500, Message: message, Data: nil})
}

// ServerErrorWithLog logs the real error then returns a safe 500 to the client.
func ServerErrorWithLog(c *gin.Context, message string, err error) {
	log.Printf("[ERROR] %s: %v  | path=%s", message, err, c.FullPath())
	c.JSON(500, Response{StatusCode: 500, Message: message, Data: nil})
}
