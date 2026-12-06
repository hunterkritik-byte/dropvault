package main

import (
	"log"
	"net/http"
	"os"
	"time"

	"github.com/hunterkritik-byte/dropvault/backend/internal/httpapi"
)

func main() {
	addr := os.Getenv("DROPVAULT_ADDR")
	if addr == "" {
		addr = ":8080"
	}

	server := &http.Server{
		Addr:              addr,
		Handler:           httpapi.New(),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	log.Printf("DropVault API listening on %s", addr)
	log.Fatal(server.ListenAndServe())
}
