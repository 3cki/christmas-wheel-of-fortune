"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Button, useDraggable } from "@heroui/react";
import { BaseModal } from "./ui/base-modal";
import { PlacesAutocomplete } from "./ui/places-autocomplete";
import { useQuestionSelection } from "@/app/hooks/use-question-selection";
import { useGoogleMapsLoaded } from "./providers/google-maps-provider";
import { useGameSession } from "./game-context";
import { type GameCategory, parseCategoryConfig } from "@/lib/game-types";
import { SpeakerWaveIcon } from "@heroicons/react/24/solid";

type ModalStep = "intro" | "challenge";

function getRandomLetter(letters: string, excludeLetter?: string): string {
  const pool = letters || "ABCDEFGHIKLMNOPRSTUVWZ";
  const available =
    excludeLetter && pool.length > 1 ? pool.replace(excludeLetter, "") : pool;
  return available[Math.floor(Math.random() * available.length)];
}

function CategoryImage({ src }: { src: string }) {
  if (!src) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt="" className="fixed left-0 h-2/3 w-auto" src={src} />;
}

interface QuestionModalProps {
  isOpen: boolean;
  onOpenChange: () => void;
  category?: GameCategory;
}

export default function QuestionModal({
  isOpen,
  onOpenChange,
  category,
}: QuestionModalProps) {
  // useDraggable types its ref as non-null; React fills it on mount.
  const targetRef = useRef<HTMLElement>(null!);
  const { moveProps } = useDraggable({
    targetRef,
    isDisabled: !isOpen,
    canOverflow: true,
  });

  const [step, setStep] = useState<ModalStep>("intro");
  const [showAnswer, setShowAnswer] = useState(false);
  const [randomLetter, setRandomLetter] = useState<string>("");
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [isLoadingTranslation, setIsLoadingTranslation] = useState(false);
  const [translationData, setTranslationData] = useState<{
    sentence: string;
    languageCode: string;
    answer: string;
    langKey: string;
  } | null>(null);
  const [place1, setPlace1] = useState<{ id: string; name: string } | null>(null);
  const [place2, setPlace2] = useState<{ id: string; name: string } | null>(null);
  const [distanceData, setDistanceData] = useState<{
    distance: number;
    place1Name: string;
    place2Name: string;
  } | null>(null);
  const [isLoadingDistance, setIsLoadingDistance] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isGoogleMapsLoaded = useGoogleMapsLoaded();
  const session = useGameSession();
  const categoryQuestions = useMemo(
    () => session.questions.filter((q) => q.categoryId === category?.id),
    [session.questions, category?.id]
  );
  const { currentQuestion, selectRandomQuestion } = useQuestionSelection(categoryQuestions);

  const kind = category?.kind;
  const categoryId = category?.id ?? "";
  const letterConfig = parseCategoryConfig("letter", category?.config);
  const promptConfig = parseCategoryConfig("photo", category?.config);
  const isStadtLandFluss = kind === "letter";
  const isQuestion = kind === "photo" || kind === "question";
  const isEntfernungRaten = kind === "distance";
  const isSpracheRaten = kind === "translate";
  // Photo and question categories without entries behave like instructions.
  const isInstructionOnly =
    kind === "instruction" || (isQuestion && categoryQuestions.length === 0);

  // Fetch random translation
  const fetchRandomTranslation = useCallback(async (excludeLang?: string) => {
    setIsLoadingTranslation(true);
    try {
      const params = new URLSearchParams({ categoryId });
      if (excludeLang) params.set("exclude", excludeLang);
      const response = await fetch(`/api/translate?${params}`);
      if (!response.ok) throw new Error("Translation failed");
      const data = await response.json();
      setTranslationData(data);
    } catch (error) {
      console.error("Failed to fetch translation:", error);
    } finally {
      setIsLoadingTranslation(false);
    }
  }, [categoryId]);

  // Play TTS audio
  const playAudio = useCallback(async (text: string, languageCode: string) => {
    setIsLoadingAudio(true);
    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoryId, text, languageCode }),
      });

      if (!response.ok) throw new Error("TTS failed");

      const { audio } = await response.json();
      const audioBlob = new Blob(
        [Uint8Array.from(atob(audio), (c) => c.charCodeAt(0))],
        { type: "audio/mp3" }
      );
      const audioUrl = URL.createObjectURL(audioBlob);

      if (audioRef.current) {
        audioRef.current.pause();
      }
      audioRef.current = new Audio(audioUrl);
      audioRef.current.onended = () => {
        setIsPlayingAudio(false);
        URL.revokeObjectURL(audioUrl);
      };
      audioRef.current.play();
      setIsPlayingAudio(true);
    } catch (error) {
      console.error("Failed to play audio:", error);
    } finally {
      setIsLoadingAudio(false);
    }
  }, [categoryId]);

  // Calculate distance between two places
  const calculateDistance = useCallback(async (placeId1: string, placeId2: string) => {
    setIsLoadingDistance(true);
    try {
      const response = await fetch("/api/distance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ placeId1, placeId2 }),
      });
      if (!response.ok) throw new Error("Distance calculation failed");
      const data = await response.json();
      setDistanceData(data);
    } catch (error) {
      console.error("Failed to calculate distance:", error);
    } finally {
      setIsLoadingDistance(false);
    }
  }, []);

  // Reset state each time the modal opens (adjusting state during render
  // instead of in an effect, see react.dev/learn/you-might-not-need-an-effect)
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setStep("intro");
      setShowAnswer(false);
      setRandomLetter("");
      setIsPlayingAudio(false);
      setTranslationData(null);
      setPlace1(null);
      setPlace2(null);
      setDistanceData(null);
    }
  }

  // Stop any playing audio when the modal closes
  useEffect(() => {
    if (!isOpen && audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
  }, [isOpen]);

  const handleShowChallenge = () => {
    if (category) {
      if (isStadtLandFluss) {
        setRandomLetter(getRandomLetter(letterConfig.letters));
      } else if (isSpracheRaten) {
        fetchRandomTranslation();
      } else if (isQuestion && !isInstructionOnly) {
        selectRandomQuestion();
      }
      setStep("challenge");
      setShowAnswer(false);
    }
  };

  const handleAnotherChallenge = () => {
    if (category) {
      if (isStadtLandFluss) {
        setRandomLetter(getRandomLetter(letterConfig.letters, randomLetter));
      } else if (isSpracheRaten) {
        fetchRandomTranslation(translationData?.langKey);
      } else {
        selectRandomQuestion();
      }
      setShowAnswer(false);
    }
  };

  const currentImage = category?.imageUrl ?? "";
  const categoryDescription = category?.description ?? "";
  const categoryLabel = category?.label ?? "";

  // Intro step: show category description
  if (step === "intro") {
    return (
      <BaseModal
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        title={categoryLabel}
        size="3xl"
        modalRef={targetRef}
        headerProps={moveProps}
        footer={
          <>
            <Button color="primary" onPress={handleShowChallenge}>
              {isInstructionOnly ? "Los geht's!" : "Aufgabe zeigen"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-8 justify-center items-center">
          <CategoryImage src={currentImage} />
          <p className="text-2xl text-center max-w-lg">{categoryDescription}</p>
        </div>
      </BaseModal>
    );
  }

  // Instruction-only categories: just show "Los geht's!" confirmation
  if (isInstructionOnly) {
    return (
      <BaseModal
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        title={categoryLabel}
        size="3xl"
        modalRef={targetRef}
        headerProps={moveProps}
        footer={
          <>
            <Button color="primary" onPress={() => onOpenChange()}>
              Fertig
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-8 justify-center items-center">
          <CategoryImage src={currentImage} />
          <p className="text-6xl font-bold text-primary">Los geht&apos;s!</p>
          <p className="text-xl text-center text-default-500">
            {categoryDescription}
          </p>
        </div>
      </BaseModal>
    );
  }

  // Stadt Land Fluss challenge: show random letter
  if (isStadtLandFluss && randomLetter) {
    return (
      <BaseModal
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        title={categoryLabel}
        size="3xl"
        modalRef={targetRef}
        headerProps={moveProps}
        footer={
          <>
            <Button color="secondary" onPress={handleAnotherChallenge}>
              Neuer Buchstabe
            </Button>
            <Button color="primary" onPress={() => onOpenChange()}>
              Fertig
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-8 justify-center items-center">
          <CategoryImage src={currentImage} />
          <p className="text-xl">Euer Buchstabe ist:</p>
          <p className="text-9xl font-bold text-primary">{randomLetter}</p>
          {letterConfig.hint && (
            <div className="text-lg text-center text-default-500">
              <p>{letterConfig.hint}</p>
            </div>
          )}
        </div>
      </BaseModal>
    );
  }

  // Photo / question challenge: show the entry, reveal answer and link
  if (isQuestion && currentQuestion) {
    const isPhoto = kind === "photo";
    const prompt = currentQuestion.prompt || promptConfig.prompt;
    return (
      <BaseModal
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        title={categoryLabel}
        size="3xl"
        modalRef={targetRef}
        headerProps={moveProps}
        footer={
          <>
            {!showAnswer && (currentQuestion.answer || currentQuestion.answerUrl) && (
              <Button onPress={() => setShowAnswer(true)}>Lösung zeigen</Button>
            )}
            {categoryQuestions.length > 1 && (
              <Button color="secondary" onPress={handleAnotherChallenge}>
                {isPhoto ? "Anderes Foto" : "Andere Frage"}
              </Button>
            )}
            <Button color="primary" onPress={() => onOpenChange()}>
              Fertig
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-6 justify-center items-center">
          {!isPhoto && <CategoryImage src={currentImage} />}
          {prompt && (
            <p className={isPhoto ? "text-xl" : "text-4xl text-center"}>{prompt}</p>
          )}
          {currentQuestion.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              alt={prompt || categoryLabel}
              className="max-h-[50vh] w-auto rounded-lg shadow-lg"
              src={currentQuestion.imageUrl}
            />
          )}
          {showAnswer && currentQuestion.answer && (
            <p className="text-3xl font-bold text-primary text-center">
              {currentQuestion.answer}
            </p>
          )}
          {showAnswer && currentQuestion.answerUrl && (
            <a
              href={currentQuestion.answerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline text-xl"
            >
              {currentQuestion.answerUrl.includes("maps.") ||
              currentQuestion.answerUrl.includes("goo.gl")
                ? "Auf Google Maps ansehen"
                : "Lösung ansehen"}
            </a>
          )}
        </div>
      </BaseModal>
    );
  }

  // Entfernung Raten challenge: autocomplete inputs for places
  if (isEntfernungRaten && step === "challenge") {
    const handlePlace1Select = (placeId: string, placeName: string) => {
      setPlace1({ id: placeId, name: placeName });
      setDistanceData(null);
      setShowAnswer(false);
      if (place2) {
        calculateDistance(placeId, place2.id);
      }
    };

    const handlePlace2Select = (placeId: string, placeName: string) => {
      setPlace2({ id: placeId, name: placeName });
      setDistanceData(null);
      setShowAnswer(false);
      if (place1) {
        calculateDistance(place1.id, placeId);
      }
    };

    const handleReset = () => {
      setPlace1(null);
      setPlace2(null);
      setDistanceData(null);
      setShowAnswer(false);
    };

    const formatDistance = (meters: number): string => {
      if (meters >= 1000) {
        return `${(meters / 1000).toFixed(1)} km`;
      }
      return `${meters} m`;
    };

    return (
      <BaseModal
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        title={categoryLabel}
        size="3xl"
        modalRef={targetRef}
        headerProps={moveProps}
        footer={
          <>
            {!showAnswer && distanceData && (
              <Button onPress={() => setShowAnswer(true)}>
                Entfernung zeigen
              </Button>
            )}
            <Button
              color="secondary"
              onPress={handleReset}
              isDisabled={!place1 && !place2}
            >
              Neu starten
            </Button>
            <Button color="primary" onPress={() => onOpenChange()}>
              Fertig
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-6 justify-center items-center">
          {promptConfig.prompt && <p className="text-xl">{promptConfig.prompt}</p>}
          {isGoogleMapsLoaded ? (
            <div className="flex flex-col gap-4 w-full max-w-md">
              <div className="flex flex-col gap-2">
                <label className="text-sm text-default-500">Von:</label>
                <PlacesAutocomplete
                  placeholder="Ersten Ort eingeben..."
                  onPlaceSelect={handlePlace1Select}
                />
              </div>
              <div className="flex justify-center">
                <span className="text-2xl">↓</span>
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm text-default-500">Nach:</label>
                <PlacesAutocomplete
                  placeholder="Zweiten Ort eingeben..."
                  onPlaceSelect={handlePlace2Select}
                />
              </div>
            </div>
          ) : (
            <p className="text-default-500">Lade Google Maps...</p>
          )}
          {isLoadingDistance && (
            <p className="text-default-500">Berechne Entfernung...</p>
          )}
          {showAnswer && distanceData && (
            <div className="flex flex-col items-center gap-2 mt-4">
              <p className="text-lg text-default-500">Luftlinie:</p>
              <p className="text-5xl font-bold text-primary">
                {formatDistance(distanceData.distance)}
              </p>
            </div>
          )}
        </div>
      </BaseModal>
    );
  }

  // Sprache Raten challenge: play audio, guess language
  if (isSpracheRaten && step === "challenge") {
    return (
      <BaseModal
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        title={categoryLabel}
        size="3xl"
        modalRef={targetRef}
        headerProps={moveProps}
        footer={
          <>
            {!showAnswer && translationData && (
              <Button onPress={() => setShowAnswer(true)}>
                Sprache zeigen
              </Button>
            )}
            <Button
              color="secondary"
              onPress={handleAnotherChallenge}
              isDisabled={isLoadingTranslation}
            >
              Andere Sprache
            </Button>
            <Button color="primary" onPress={() => onOpenChange()}>
              Fertig
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-8 justify-center items-center py-8">
          <p className="text-xl">Welche Sprache ist das?</p>
          {isLoadingTranslation ? (
            <div className="flex flex-col items-center gap-4">
              <div className="h-20 w-20 rounded-full bg-default-200 animate-pulse" />
              <p className="text-lg text-default-500">Übersetze...</p>
            </div>
          ) : translationData ? (
            <div className="flex flex-col items-center gap-4">
              <Button
                size="lg"
                color="primary"
                isIconOnly
                isLoading={isLoadingAudio}
                onPress={() =>
                  playAudio(translationData.sentence, translationData.languageCode)
                }
                className="h-20 w-20 min-w-0 rounded-full"
              >
                {!isLoadingAudio && <SpeakerWaveIcon className="h-10 w-10" />}
              </Button>
              <p className="text-lg text-default-500">
                {isPlayingAudio ? "Spielt ab..." : "Klicken zum Abspielen"}
              </p>
            </div>
          ) : (
            <p className="text-lg text-danger">Fehler beim Laden</p>
          )}
          {showAnswer && translationData && (
            <p className="text-3xl font-bold text-primary mt-4">
              {translationData.answer}
            </p>
          )}
        </div>
      </BaseModal>
    );
  }

  return null;
}
