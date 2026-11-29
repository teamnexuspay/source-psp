import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface NexusPayLogoProps {
  size?: number;
}

export const NexusPayLogo: React.FC<NexusPayLogoProps> = ({ size = 90 }) => {
  const outerSize = size;
  const innerSize = size * 0.62;

  return (
    <View style={[styles.container, { width: outerSize, height: outerSize }]}>
      {/* Outer Glowing / Gradient Ring Effect */}
      <View
        style={[
          styles.outerRing,
          {
            width: outerSize,
            height: outerSize,
            borderRadius: outerSize / 2,
          },
        ]}
      />

      {/* Intersecting Orbit Rings for Global Nexus */}
      <View
        style={[
          styles.orbitHorizontal,
          {
            width: outerSize * 0.95,
            height: outerSize * 0.45,
            borderRadius: outerSize * 0.45,
          },
        ]}
      />
      <View
        style={[
          styles.orbitVertical,
          {
            width: outerSize * 0.45,
            height: outerSize * 0.95,
            borderRadius: outerSize * 0.45,
          },
        ]}
      />

      {/* Central Core Sphere */}
      <View
        style={[
          styles.coreCircle,
          {
            width: innerSize,
            height: innerSize,
            borderRadius: innerSize / 2,
          },
        ]}
      >
        {/* Stylized 'N' & 'P' Interlocked Icon */}
        <View style={styles.iconContent}>
          <Text style={[styles.symbolText, { fontSize: size * 0.35 }]}>N</Text>
          <View style={styles.badgeDot} />
        </View>
      </View>

      {/* Decorative Transfer Arrow Dots */}
      <View style={[styles.nodeDot, styles.topRightDot]} />
      <View style={[styles.nodeDot, styles.bottomLeftDot]} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  outerRing: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: 'rgba(6, 182, 212, 0.4)', // Cyan glow
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    shadowColor: '#06B6D4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 8,
  },
  orbitHorizontal: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: 'rgba(99, 102, 241, 0.6)', // Indigo accent ring
    transform: [{ rotate: '-25deg' }],
  },
  orbitVertical: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: 'rgba(16, 185, 129, 0.6)', // Emerald accent ring
    transform: [{ rotate: '35deg' }],
  },
  coreCircle: {
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#06B6D4',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 6,
  },
  iconContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbolText: {
    fontWeight: '900',
    color: '#06B6D4',
    letterSpacing: -1,
  },
  badgeDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10B981',
    position: 'absolute',
    top: 4,
    right: -4,
  },
  nodeDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#38BDF8',
  },
  topRightDot: {
    top: 4,
    right: 6,
  },
  bottomLeftDot: {
    bottom: 4,
    left: 6,
    backgroundColor: '#10B981',
  },
});
