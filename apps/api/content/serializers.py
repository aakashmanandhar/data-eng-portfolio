from rest_framework import serializers
from .models import CaseStudy, BlogPost, ADR, ProfileStatus, ContactMessage, Platform


class CaseStudySerializer(serializers.ModelSerializer):
    class Meta:
        model = CaseStudy
        fields = [
            'id', 'title', 'slug', 'summary', 'problem',
            'architecture', 'outcome', 'tech_stack',
            'readme_content', 'pdf_document',
            'is_featured', 'created_at', 'updated_at'
        ]


class BlogPostSerializer(serializers.ModelSerializer):
    class Meta:
        model = BlogPost
        fields = [
            'id', 'title', 'slug', 'excerpt', 'body',
            'created_at', 'updated_at'
        ]

class ADRSerializer(serializers.ModelSerializer):
    class Meta:
        model = ADR
        fields = [
            'id', 'title', 'slug', 'context', 'decision',
            'consequences', 'created_at', 'updated_at'
        ]

class ProfileStatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProfileStatus
        fields = ['status', 'now_building', 'resume_pdf', 'about_text', 'profile_photo', 'headline_main', 'subtext', 'updated_at']
        
class ContactMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = ['id', 'name', 'email', 'message', 'created_at', 'is_read']
        read_only_fields = ['id', 'created_at', 'is_read']
        extra_kwargs = {
            'name': {'max_length': 120},
            'email': {'max_length': 254},
            'message': {'max_length': 4000},
        }


class PlatformSerializer(serializers.ModelSerializer):
    class Meta:
        model = Platform
        fields = ["id", "name", "slug", "tagline", "url", "icon", "badge", "open_in_new_tab"]
