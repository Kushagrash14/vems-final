  import mongoose from "mongoose";

  const materialSchema = new mongoose.Schema({
    name:String,
    material: String,
    quantity: Number,
    invoiceNo: String,
    unit: String,
    invoiceAmount: Number,
    seal: String,
    customer: String,
    supplier: String,
  }, { _id: false });

  const remarkSchema = new mongoose.Schema({
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    authorName: { type: String, required: true },
    department: { type: String, enum: ["Security", "Store", "Dispatch"], required: true },
    factoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Factory", required: true },
    factoryName: String,
    siteName: String,
    blockName: String,
    createdAt: { type: Date, default: Date.now, required: true },
  });

  const TripSchema = new mongoose.Schema({
    currentSegment: {
      type: mongoose.Schema.Types.ObjectId,
      ref:"TripSegment"
    },
    
    vehicleId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "Vehicle",
      required: true,
    },

    type: {
      type: String,
      enum: ["internal_transfer", "external_delivery"],
      required: true,
      index: true
    },

    phase: {
      type: String,
      enum: ["ORIGIN", "DESTINATION", "ROUTE_UPDATE"],
      default: "ORIGIN",
      index: true
    },
    
    location: {
      type: String,
      enum: ["inside_factory", "enroute", "outside_factory"],
      default: "outside_factory",
      index: true
    },

    status: {
      type: String,
      enum: ["ORIGIN", "IN_TRANSIT", "ROUTE_CHANGED", "ARRIVED", "DESTINATION" ],
      default: "ORIGIN",
      index: true
    },

    tripState: {
      type: String,
      enum: [ "ACTIVE", "COMPLETED", "CLOSED", "CANCELLED"],
      default: "ACTIVE",
      index: true,
    },

    externalSource: String,  
    externalDestination: String, 

    sourceFactoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Factory",
      index: true
    },

    destinationFactoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Factory",
      default: null,
      index: true
    },

    currentFactoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Factory",
      default: null,
      index: true
    },

    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Driver",
      default: null,
      index: true
    },

    purpose: String,

    reason:{
      type: String,
    },

    loadStatus: {
      type: String,
      enum: ["pending", "loaded", "unloaded"],
      default: "pending"
    },

    materials: [materialSchema],

    remarks: { type: [remarkSchema], default: [] },

    startedAt: Date,
    arrivedAt: Date, 

    checkedInAt: {
      type: Date,
      default: null,
    }, 

    completedAt: Date,
    createdBy: String ,

    delayAlertLevel:{
      type: Number,
      enum: [0, 1, 2, 3], // 0 - No Alert, 1 - Warning, 2 - Critical
      default: 0,
      index: true
    },

    delayAlertMeta: {
      level1SentAt: Date,
      level2SentAt: Date,
      level3SentAt: Date
    },

    waitingSince: {
      type: Date,
      default: null,
    },

    tripHistory: [{
      status: String,
      location: String,
      phase: String,
      actionBy: String,
      actionDetails:{
        siteId          : { type: mongoose.Schema.Types.ObjectId, ref: "Site" },
        blockId         : { type: mongoose.Schema.Types.ObjectId, ref: "Block" },
      },
      actionLocation: String,
      factoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Factory" },
      action:{
        type: String,
        enum: [
          "begin", "arrived", "checkin", "intra_plant_checkin", 
          "checkout", "load", "unload", "cancelled", "complete", 
          "closed", "route_change", 
          // INTRA PLANT MOVEMENT ACTIONS
          "dispatched",
        ]
      },
      
      deviceDetails: {
        deviceId: String,
        deviceType: String,
        deviceOS: String,
        deviceOSVersion: String,
        appVersion: String,
        ipAddress: String,
      },

      timestamp: Date,
      segment: {
        movementType: String,
        externalSource: String,
        externalDestination: String,
        sourceFactoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Factory" },
        destinationFactoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Factory" },
        startedAt: Date,
        completedAt: Date
      },
      tripSegmentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "TripSegment"
      }
    }],

    isIntraPlant: Boolean,

    siteId:{
      type: mongoose.Schema.Types.ObjectId,
      ref:"Site"
    },
    
    blockId:{
      type: mongoose.Schema.Types.ObjectId,
      ref:"Block"
    },

    sourceSiteId:{
      type: mongoose.Schema.Types.ObjectId,
      ref:"Site"
    },
    sourceBlockId:{
      type: mongoose.Schema.Types.ObjectId,
      ref:"Block"
    },

    destinationSiteId:{
      type: mongoose.Schema.Types.ObjectId,
      ref:"Site"
    },

    destinationBlockId:{
      type: mongoose.Schema.Types.ObjectId,
      ref:"Block"
    },

  }, { timestamps: true });

  TripSchema.index({vehicleId: 1},{
      unique: true,
      partialFilterExpression: {
        tripState: {
          $in: ["ACTIVE"]
        }
      }
    }
  );

  TripSchema.index({ sourceFactoryId: 1, status: 1 });
  TripSchema.index({ destinationFactoryId: 1, status: 1 });
  TripSchema.index({ createdAt: -1 });

  export default mongoose.model("Trip", TripSchema);
