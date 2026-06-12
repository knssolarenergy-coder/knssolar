CREATE TABLE "site_visits" (
	"id" text PRIMARY KEY NOT NULL,
	"customer_name" text NOT NULL,
	"phone" text NOT NULL,
	"address" text NOT NULL,
	"city" text,
	"purpose" text NOT NULL,
	"notes" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"assigned_to" text,
	"scheduled_date" text,
	"scheduled_time" text,
	"technician_notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "technician_locations" (
	"technician_id" text PRIMARY KEY NOT NULL,
	"attendance_id" text NOT NULL,
	"latitude" text NOT NULL,
	"longitude" text NOT NULL,
	"address" text,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "site_visits" ADD CONSTRAINT "site_visits_assigned_to_users_id_fk" FOREIGN KEY ("assigned_to") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technician_locations" ADD CONSTRAINT "technician_locations_technician_id_users_id_fk" FOREIGN KEY ("technician_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;