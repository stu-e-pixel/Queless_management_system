const { Server } = require("socket.io");
const QueueDisplayModel = require("../model/QueueDisplayModel");

let io;

const getQueueRoom = (organizationId, branchId, departmentId) =>
  `queue:${organizationId}:${branchId}:${departmentId}`;

const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL,
      methods: ["GET", "POST"],
    },
  });

  io.on("connection", (socket) => {
    socket.on("queue:join", async (payload, callback) => {
      try {
        const { organizationId, branchId, departmentId } = payload || {};

        if (!organizationId || !branchId || !departmentId) {
          return callback?.({
            success: false,
            message: "organizationId, branchId and departmentId are required",
          });
        }

        const display = await QueueDisplayModel.findOne({
          organizationId,
          branchId,
          departmentId,
          isActive: true,
          isDeleted: false,
        }).lean();

        if (!display) {
          return callback?.({
            success: false,
            message: "Active queue display not found",
          });
        }

        const room = getQueueRoom(
          organizationId,
          branchId,
          departmentId
        );

        await socket.join(room);

        callback?.({ success: true, message: "Joined queue display room" });
      } catch (error) {
        callback?.({ success: false, message: "Could not join queue room" });
      }
    });

    socket.on("disconnect", () => {

    });
  });

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error("Socket.IO has not been initialized");
  }

  return io;
};

module.exports = {
  initSocket,
  getIO,
  getQueueRoom,
};