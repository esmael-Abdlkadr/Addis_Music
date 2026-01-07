const mm = require("music-metadata");
const ytdl = require("ytdl-core");
const fs = require("fs");
const path = require("path");
const multer = require("multer");

const Song = require("../model/songModel");
const factory = require("./factoryHandler");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/AsyncHandler");

const multerAudioFilter = (req, file, cb) => {
  if (file.mimetype.startsWith("audio")) {
    cb(null, true);
  } else {
    cb(new AppError("Please upload only audio files", 400), false);
  }
};

const multerAudioStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "public/songs");
  },
  filename: (req, file, cb) => {
    cb(null, `${file.originalname}`);
  },
});

const uploadAudio = multer({
  storage: multerAudioStorage,
  fileFilter: multerAudioFilter,
});

exports.uploadAudio = uploadAudio.single("audio");

exports.extractMetadata = async (req, res, next) => {
  try {
    const audioFilePath = req.file.path;
    const metadata = await mm.parseFile(audioFilePath, { duration: true });

    req.body.metadata = metadata.common;
    req.body.audioName = req.file.originalname;

    next();
  } catch (err) {
    console.error("Error extracting metadata:", err.message);
    return next(new AppError("Error extracting metadata", 500));
  }
};

exports.handleYouTubeLink = asyncHandler(async (req, res, next) => {
  try {
    const youtubeUrl = req.body.youtubeUrl;

    const info = await ytdl.getInfo(youtubeUrl);
    const audioBuffer = await ytdl(youtubeUrl, {
      filter: "audioonly",
      quality: "highestaudio",
    }).pipe(require("bl")());

    req.body.metadata = {
      title: info.videoDetails.title,
      artist: info.videoDetails.author.name,
      duration: parseInt(info.videoDetails.lengthSeconds),
    };
    req.body.audioBuffer = audioBuffer;

    next();
  } catch (err) {
    console.error("Error handling YouTube link:", err.message);
    return next(new AppError("Error handling YouTube link", 500));
  }
});

exports.addSongFromYouTube = asyncHandler(async (req, res, next) => {
  try {
    const songData = {
      title: req.body.title || req.body.metadata.title || "Unknown Title",
      user: req.user.id,
      fileName: req.body.metadata.title || "Unknown Filename",
      artist: req.body.artist || req.body.metadata.artist || "Unknown Artist",
      genre: req.body.genre || "Unknown",
      duration: req.body.duration || req.body.metadata.duration || 0,
      releaseDate: req.body.releaseDate || null,
    };

    const song = await Song.create(songData);

    if (song.audio) {
      const audioBuffer = Buffer.concat(await req.body.audioBuffer.toArray());
      const audioFilePath = path.join("public/songs", `${song.fileName}.mp3`);
      fs.writeFileSync(audioFilePath, audioBuffer);

      song.audio.data = audioBuffer;
      song.audio.contentType = "audio/mpeg";

      await song.save();

      res.status(201).json({
        status: "success",
        data: { song },
      });
    } else {
      return next(
        new AppError(
          "Error adding song from YouTube: Audio property is undefined",
          500
        )
      );
    }
  } catch (err) {
    console.error("Error adding song from YouTube:", err);
    return next(new AppError("Error adding song from YouTube", 500));
  }
});

exports.addSong = asyncHandler(async (req, res, next) => {
  try {
    const songData = {
      title: req.body.title || req.body.metadata.title || "Unknown Title",
      user: req.user.id,
      fileName: req.body.audioName || "Unknown Filename",
      artist: req.body.artist || req.body.metadata.artist || "Unknown Artist",
      genre: req.body.genre || "Unknown",
      duration: req.body.duration || req.body.metadata.duration || 0,
      releaseDate: req.body.releaseDate || null,
    };

    const doc = await Song.create(songData);

    res.status(201).json({
      status: "success",
      data: { doc },
    });
  } catch (err) {
    console.error("Error adding song:", err.message);
    return next(new AppError("Error adding song", 500));
  }
});

exports.searchSong = asyncHandler(async (req, res, next) => {
  const { query } = req.query;
  if (!query) {
    return next(new AppError("search query required", 400));
  }
  const song = await Song.find({
    user: req.user.id,
    $or: [
      { title: { $regex: query, $options: "i" } },
      { artist: { $regex: query, $options: "i" } },
    ],
  });
  res.status(200).json({
    status: "success",
    data: { song },
  });
});

exports.filterSongs = asyncHandler(async (req, res, next) => {
  const { artist } = req.query;
  const filter = { user: req.user.id };

  if (artist) {
    filter.artist = artist;
  }

  const song = await Song.find(filter);
  res.status(200).json({
    status: "success",
    data: { song },
  });
});

exports.getAllSong = factory.getAll(Song);
exports.getOneSong = factory.getOne(Song);
exports.updateSongInfo = factory.updateOne(Song);
exports.deleteSong = factory.deleteOne(Song);
