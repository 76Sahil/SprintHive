-- SprintHive Database Schema
-- This script creates all necessary tables for the SprintHive project management application

-- Drop tables if they exist (for clean recreation)
DROP TABLE IF EXISTS messages;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS project_members;
DROP TABLE IF EXISTS tasks;
DROP TABLE IF EXISTS boards;
DROP TABLE IF EXISTS conversations;
DROP TABLE IF EXISTS invitations;
DROP TABLE IF EXISTS projects;
DROP TABLE IF EXISTS users;

-- Create users table
CREATE TABLE users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('ADMIN', 'MANAGER', 'MEMBER') NOT NULL,
    status ENUM('INVITED', 'ACTIVE') NOT NULL DEFAULT 'ACTIVE',
    force_password_change BOOLEAN NOT NULL DEFAULT FALSE,
    title VARCHAR(255),
    department VARCHAR(255),
    avatar VARCHAR(255)
);

-- Create projects table
CREATE TABLE projects (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    created_by BIGINT NOT NULL,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
);

-- Create project_members table (junction table for many-to-many relationship)
CREATE TABLE project_members (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_project_user (project_id, user_id)
);

-- Create boards table
CREATE TABLE boards (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT NOT NULL,
    name VARCHAR(255) NOT NULL,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

-- Create tasks table
CREATE TABLE tasks (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    board_id BIGINT NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    status ENUM('TODO', 'INPROGRESS', 'REVIEW', 'DONE') NOT NULL DEFAULT 'TODO',
    assigned_to BIGINT,
    priority VARCHAR(50) NOT NULL DEFAULT 'medium',
    due_date DATE,
    FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE,
    FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
);

-- Create conversations table
CREATE TABLE conversations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    type ENUM('GROUP', 'DM', 'HELP') NOT NULL
);

-- Create messages table
CREATE TABLE messages (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    conversation_id BIGINT NOT NULL,
    sender_id BIGINT NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Create notifications table
CREATE TABLE notifications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    message VARCHAR(255) NOT NULL,
    read_status BOOLEAN NOT NULL DEFAULT FALSE,
    type VARCHAR(50) NOT NULL DEFAULT 'info',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Create invitations table
CREATE TABLE invitations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    token VARCHAR(255) NOT NULL UNIQUE,
    status VARCHAR(50) NOT NULL DEFAULT 'pending'
);

-- Create indexes for better performance
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_projects_created_by ON projects(created_by);
CREATE INDEX idx_project_members_project_id ON project_members(project_id);
CREATE INDEX idx_project_members_user_id ON project_members(user_id);
CREATE INDEX idx_boards_project_id ON boards(project_id);
CREATE INDEX idx_tasks_board_id ON tasks(board_id);
CREATE INDEX idx_tasks_assigned_to ON tasks(assigned_to);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX idx_messages_sender_id ON messages(sender_id);
CREATE INDEX idx_messages_created_at ON messages(created_at);
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_notifications_read_status ON notifications(read_status);
CREATE INDEX idx_invitations_token ON invitations(token);
CREATE INDEX idx_invitations_email ON invitations(email);

-- Insert sample data for testing (optional)
-- You can comment out this section if you don't want sample data

-- Insert sample users
INSERT INTO users (name, email, password, role, status) VALUES
('Admin User', 'admin@sprinthive.com', '$2a$10$dummyHashedPassword', 'ADMIN', 'ACTIVE'),
('Manager User', 'manager@sprinthive.com', '$2a$10$dummyHashedPassword', 'MANAGER', 'ACTIVE'),
('Member User', 'member@sprinthive.com', '$2a$10$dummyHashedPassword', 'MEMBER', 'ACTIVE');

-- Insert sample project
INSERT INTO projects (name, description, created_by) VALUES
('Sample Project', 'This is a sample project for testing', 1);

-- Insert sample project members
INSERT INTO project_members (project_id, user_id) VALUES
(1, 1), (1, 2), (1, 3);

-- Insert sample boards
INSERT INTO boards (project_id, name) VALUES
(1, 'To Do'), (1, 'In Progress'), (1, 'Done');

-- Insert sample tasks
INSERT INTO tasks (board_id, title, description, status, assigned_to, priority) VALUES
(1, 'Setup Database', 'Create database schema', 'DONE', 1, 'high'),
(1, 'Create API Endpoints', 'Implement REST API', 'INPROGRESS', 2, 'medium'),
(2, 'Frontend Development', 'Build user interface', 'TODO', 3, 'low');

-- Insert sample conversation
INSERT INTO conversations (type) VALUES ('GROUP');

-- Insert sample messages
INSERT INTO messages (conversation_id, sender_id, message) VALUES
(1, 1, 'Welcome to SprintHive!'),
(1, 2, 'Thanks! Looking forward to working together.');

-- Insert sample notifications
INSERT INTO notifications (user_id, message, type) VALUES
(1, 'New task assigned to you', 'task'),
(2, 'Project updated successfully', 'info');
