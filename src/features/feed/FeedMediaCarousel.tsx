import { useEffect, useState } from 'react';
import { Image, ScrollView, useWindowDimensions, View } from 'react-native';

type FeedCarouselSlide = { uri: string; label: string };

const FEED_SCROLL_H_PAD = 14;

export function FeedMediaCarousel({
  styles,
  slides,
}: {
  styles: Record<string, any>;
  slides: FeedCarouselSlide[];
}) {
  const { width: winW } = useWindowDimensions();
  const [pageWidth, setPageWidth] = useState(() => Math.max(1, winW - FEED_SCROLL_H_PAD * 2));
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setPageWidth(Math.max(1, winW - FEED_SCROLL_H_PAD * 2));
  }, [winW]);

  return (
    <View
      style={styles.feedMediaBleed}
      onLayout={(e) => {
        const nw = Math.round(e.nativeEvent.layout.width);
        if (nw > 0) setPageWidth(nw);
      }}
    >
      <ScrollView
        horizontal
        pagingEnabled
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        keyboardShouldPersistTaps="handled"
        style={{ width: pageWidth }}
        onScroll={(e) => {
          const x = e.nativeEvent.contentOffset.x;
          const nextIndex = Math.round(x / Math.max(1, pageWidth));
          setActiveIndex(Math.max(0, Math.min(slides.length - 1, nextIndex)));
        }}
        scrollEventThrottle={16}
      >
        {slides.map((slide) => (
          <Image
            key={slide.uri}
            source={{ uri: slide.uri }}
            style={[styles.feedMediaCarouselImage, { width: pageWidth }]}
            resizeMode="cover"
            accessibilityLabel={slide.label}
          />
        ))}
      </ScrollView>
      {slides.length > 1 ? (
        <View style={styles.feedMediaDotsRow}>
          {slides.map((slide, idx) => (
            <View
              key={`${slide.uri}-dot`}
              style={[styles.feedMediaDot, idx === activeIndex && styles.feedMediaDotActive]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}
