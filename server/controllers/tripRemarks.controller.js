import mongoose from "mongoose";
import Trip from "../db/models/Vehicle-Model/trip.model.js";
import User from "../db/models/User-Model/user.model.js";
// Register referenced models before populating the author's location.
import "../db/models/factory-model/factory.model.js";
import "../db/models/Vehicle-Model/site.model.js";
import "../db/models/Vehicle-Model/block.model.js";

const DEPARTMENTS = {
  atGate: "Security",
  storeSite: "Store",
  dispatchSite: "Dispatch",
};

export const addTripRemark = async (req, res) => {
  try {
    const { tripId } = req.params;
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";

    if (!mongoose.isObjectIdOrHexString(tripId)) {
      return res.status(400).json({ message: "Invalid trip ID." });
    }
    if (!text || text.length > 1000) {
      return res.status(400).json({ message: "Enter a remark between 1 and 1000 characters." });
    }

    const user = await User.findById(req.userId)
      .select("name role workLocation factory siteId blockId isBlocked isDeleted status")
      .populate("factory", "name")
      .populate("siteId", "name")
      .populate("blockId", "name");

    if (!user || user.isBlocked || user.isDeleted || user.status !== "active") {
      return res.status(403).json({ message: "Your account cannot add remarks." });
    }

    const department = DEPARTMENTS[user.workLocation];
    if (user.role !== "user" || !department || !user.factory?._id) {
      return res.status(403).json({ message: "Only Security, Store and Dispatch staff can add remarks." });
    }

    // Match the factory access used by the trip details endpoint. Author and
    // location information always come from the authenticated account.
    const factoryId = user.factory._id;
    const remark = {
      _id: new mongoose.Types.ObjectId(),
      text,
      authorId: user._id,
      authorName: user.name,
      department,
      factoryId,
      factoryName: user.factory.name,
      siteName: user.siteId?.name || "",
      blockName: user.blockId?.name || "",
      createdAt: new Date(),
    };

    const result = await Trip.updateOne(
      {
        _id: tripId,
        $or: [
          { sourceFactoryId: factoryId },
          { destinationFactoryId: factoryId },
          { currentFactoryId: factoryId },
        ],
      },
      { $push: { remarks: remark } },
      // A note must not count as a workflow update or reset any waiting clock.
      { runValidators: true, timestamps: false },
    );

    if (!result.matchedCount) {
      return res.status(404).json({ message: "Trip not found or you do not have access to it." });
    }

    return res.status(201).json({ success: true, message: "Remark added successfully.", remark });
  } catch (error) {
    console.error("Error adding trip remark:", error);
    return res.status(500).json({ message: "Could not save the remark. Please try again." });
  }
};
