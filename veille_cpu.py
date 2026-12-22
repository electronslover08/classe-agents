"""Écrit la charge du processeur pour la classe : « occupé N % », moyenne des 2 dernières secondes, deux fois par seconde.
Usage : python veille_cpu.py FICHIER HEURES"""
import collections, sys, time
import psutil

sortie, fin = sys.argv[1], time.time() + float(sys.argv[2]) * 3600
mesures = collections.deque(maxlen=4)
while time.time() < fin:
    mesures.append(psutil.cpu_percent(interval=0.5))
    try:
        with open(sortie, "w", encoding="utf-8") as f:
            f.write(f"occupé {sum(mesures) / len(mesures):.0f} %")
    except PermissionError:  # le panneau lit le fichier à cet instant : la mesure suivante passera
        pass
