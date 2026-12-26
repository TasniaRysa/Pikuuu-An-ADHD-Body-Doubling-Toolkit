const collections = {
  users: {
    bsonType: "object",
    required: ["email", "displayName", "passwordHash"],
    properties: {
      email: { bsonType: "string", minLength: 3 },
      displayName: { bsonType: "string", minLength: 1 },
      passwordHash: { bsonType: "string", minLength: 1 },
      coinBalance: { bsonType: ["int", "double"], minimum: 0 },
      diamondBalance: { bsonType: ["int", "double"], minimum: 0 },
      dailyStartTimes: {
        bsonType: "array",
        maxItems: 8,
        uniqueItems: true,
        items: { bsonType: "string", pattern: "^([01][0-9]|2[0-3]):[0-5][0-9]$" },
      },
      timezone: { bsonType: ["string", "null"], maxLength: 100 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
    },
  },
  tasks: {
    bsonType: "object",
    required: ["userId", "title", "priority", "estimatedMinutes", "steps", "completed"],
    properties: {
      userId: { bsonType: "objectId" },
      title: { bsonType: "string", minLength: 1 },
      priority: { enum: ["High", "Normal", "Low"] },
      priorityStars: { bsonType: ["int", "double"], minimum: 1, maximum: 5, multipleOf: 1 },
      deadline: { bsonType: ["date", "null"] },
      estimatedMinutes: { bsonType: ["int", "double"], minimum: 1 },
      steps: {
        bsonType: "array",
        items: {
          bsonType: "object",
          required: ["title", "completed"],
          properties: {
            _id: { bsonType: "objectId" },
            title: { bsonType: "string", minLength: 1 },
            completed: { bsonType: "bool" },
            completedAt: { bsonType: ["date", "null"] },
          },
        },
      },
      completed: { bsonType: "bool" },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
    },
  },
  focus_sessions: {
    bsonType: "object",
    required: ["userId", "taskId", "startedAt", "estimatedMinutes", "status"],
    properties: {
      userId: { bsonType: "objectId" },
      taskId: { bsonType: "objectId" },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
      startedAt: { bsonType: "date" },
      endedAt: { bsonType: ["date", "null"] },
      estimatedMinutes: { bsonType: ["int", "double"], minimum: 1 },
      status: { enum: ["active", "completed", "abandoned"] },
    },
  },
  notifications: {
    bsonType: "object",
    required: ["userId", "type", "message", "createdAt"],
    properties: {
      userId: { bsonType: "objectId" },
      taskId: { bsonType: ["objectId", "null"] },
      type: { enum: ["deadline", "timer", "reminder", "reward"] },
      message: { bsonType: "string", minLength: 1 },
      scheduledAt: { bsonType: ["date", "null"] },
      readAt: { bsonType: ["date", "null"] },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
    },
  },
  rewards: {
    bsonType: "object",
    required: ["userId", "type", "amount", "reason", "earnedAt"],
    properties: {
      userId: { bsonType: "objectId" },
      taskId: { bsonType: ["objectId", "null"] },
      type: { enum: ["coin", "diamond"] },
      amount: { bsonType: ["int", "double"], minimum: 1 },
      reason: { bsonType: "string", minLength: 1 },
      earnedAt: { bsonType: "date" },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
    },
  },
};

const ping = db.runCommand({ ping: 1 });
if (ping.ok !== 1) {
  throw new Error(`MongoDB ping failed: ${JSON.stringify(ping)}`);
}

const existing = new Set(db.getCollectionNames());
for (const [name, schema] of Object.entries(collections)) {
  if (existing.has(name)) {
    db.runCommand({
      collMod: name,
      validator: { $jsonSchema: schema },
      validationLevel: "strict",
      validationAction: "error",
    });
  } else {
    db.createCollection(name, {
      validator: { $jsonSchema: schema },
      validationLevel: "strict",
      validationAction: "error",
    });
  }
}

db.users.createIndex({ email: 1 }, { unique: true });
db.tasks.createIndex({ userId: 1, completed: 1, priorityStars: -1, deadline: 1 });
db.focus_sessions.createIndex({ userId: 1, startedAt: -1 });
db.focus_sessions.createIndex({ userId: 1, taskId: 1, status: 1 });
db.notifications.createIndex({ userId: 1, readAt: 1, scheduledAt: 1 });
db.rewards.createIndex({ userId: 1, earnedAt: -1 });

print(`MongoDB Atlas connected; collections configured in "${db.getName()}".`);
